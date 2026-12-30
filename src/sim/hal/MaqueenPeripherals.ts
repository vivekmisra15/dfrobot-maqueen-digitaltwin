import {
  packHardwareConfigFlags,
  SAB_SLOTS,
  unpackHardwareConfigFlags,
  type AudioCommand,
  type HardwareEvent,
  type MaqueenSnapshot,
  type PinSnapshot,
} from '../runtime/RuntimeProtocol';
import {
  detectHardwareConfigConflicts,
  MAQUEEN_LITE_V4_2_PINS,
  type HardwareConfig,
} from './BoardProfiles';
import type { MaqueenCoprocessor, VirtualExternalI2CDevice } from './MaqueenCoprocessor';
import type { VirtualGPIOBus } from './VirtualGPIOBus';

export type PeripheralsAudioEmitter = (cmd: AudioCommand) => void;
export type PeripheralsEventEmitter = (
  category: HardwareEvent['category'],
  severity: HardwareEvent['severity'],
  message: string
) => void;

export interface EnvironmentSensorProviders {
  getLineSensors?: () => { left: 0 | 1; right: 0 | 1 };
  getUltrasonicDistanceCm?: () => number | null;
}

/**
 * Direct-GPIO DFRobot Maqueen Lite 4.2 Peripherals:
 *   - P0 : Onboard Passive Buzzer (gated by physical slide switch) + Gravity P0
 *   - P1 : HC-SR04 Ultrasonic TRIG + Gravity P1
 *   - P2 : HC-SR04 Ultrasonic ECHO + Gravity P2
 *   - P8 : Left Red Front Headlight
 *   - P12: Right Red Front Headlight
 *   - P13: Left IR Line-Tracking Sensor (0 = black line, 1 = white surface)
 *   - P14: Right IR Line-Tracking Sensor (0 = black line, 1 = white surface)
 *   - P15: 4x WS2812B RGB Underglow Ambient LEDs
 *   - P16: 38 kHz NEC Infrared Receiver (active-low pulse train)
 */
export class MaqueenPeripherals {
  private readonly gpio: VirtualGPIOBus;
  private readonly coprocessor: MaqueenCoprocessor;
  private readonly externalI2C: VirtualExternalI2CDevice;
  private readonly controlView: Int32Array | null;
  private readonly emitAudio?: PeripheralsAudioEmitter;
  private readonly emitEvent?: PeripheralsEventEmitter;

  private config: HardwareConfig;
  private lastPackedHwFlags: number;
  private onExternalI2CChange?: (enabled: boolean) => void;
  private envProviders: EnvironmentSensorProviders = {};

  // Local test overrides (for headless tests without SAB)
  private localLineLeft: 0 | 1 = 1;
  private localLineRight: 0 | 1 = 1;
  private localLineOverride = false;
  private localUltrasonicCm: number | null = 35;
  private localUltrasonicOverride = false;
  private localExpInputs: [number, number, number] = [0, 0, 0];

  // Live actuator / output states
  private headlightLeft = 0;
  private headlightRight = 0;
  private rgbLeds: Array<[number, number, number]> = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  private buzzerActive = false;
  private buzzerFreqHz = 0;

  // HC-SR04 trigger edge tracking
  private trigPrevHigh = false;
  private trigRiseUs = 0;
  private ultrasonicLastReadCm: number | null = null;

  // NEC IR receiver state
  private lastIrSeq = 0;
  private lastIrCode: number | null = null;
  private lastIrTimeMs: number | null = null;

  // Expansion output states (digital_out / pwm_out)
  private expOutputValues: [number, number, number] = [0, 0, 0];

  constructor(params: {
    gpio: VirtualGPIOBus;
    coprocessor: MaqueenCoprocessor;
    externalI2C: VirtualExternalI2CDevice;
    config: HardwareConfig;
    controlView: Int32Array | null;
    emitAudio?: PeripheralsAudioEmitter;
    emitEvent?: PeripheralsEventEmitter;
    onExternalI2CChange?: (enabled: boolean) => void;
  }) {
    this.gpio = params.gpio;
    this.coprocessor = params.coprocessor;
    this.externalI2C = params.externalI2C;
    this.config = params.config;
    this.lastPackedHwFlags = packHardwareConfigFlags(params.config);
    this.controlView = params.controlView;
    this.emitAudio = params.emitAudio;
    this.emitEvent = params.emitEvent;
    this.onExternalI2CChange = params.onExternalI2CChange;

    if (this.controlView) {
      Atomics.store(this.controlView, SAB_SLOTS.MAQUEEN_HW_FLAGS, this.lastPackedHwFlags);
    }

    this.attachPinHooks();
  }

  public setConfig(config: HardwareConfig, syncToSab = true): void {
    const prevBuzzer = this.config.buzzerSwitchOn;
    const prevExtI2C = this.config.expansion.externalI2CDevice;
    this.config = config;
    this.lastPackedHwFlags = packHardwareConfigFlags(config);
    if (syncToSab && this.controlView) {
      Atomics.store(this.controlView, SAB_SLOTS.MAQUEEN_HW_FLAGS, this.lastPackedHwFlags);
    }
    this.coprocessor.setConfig(config);

    if (prevBuzzer && !config.buzzerSwitchOn && this.buzzerActive) {
      this.stopBuzzer(0);
    }
    if (prevExtI2C !== config.expansion.externalI2CDevice) {
      this.onExternalI2CChange?.(config.expansion.externalI2CDevice);
    }

    const conflicts = detectHardwareConfigConflicts(config);
    for (const c of conflicts) {
      this.emitEvent?.('conflict', 'warn', c.message);
    }
  }

  public getConfig(): HardwareConfig {
    return this.config;
  }

  public setEnvironmentProviders(providers: EnvironmentSensorProviders): void {
    this.envProviders = providers;
  }

  public setLocalLineSensors(left: 0 | 1, right: 0 | 1): void {
    this.localLineLeft = left;
    this.localLineRight = right;
    this.localLineOverride = true;
  }

  public setLocalUltrasonicCm(cm: number | null): void {
    this.localUltrasonicCm = cm;
    this.localUltrasonicOverride = true;
  }

  public clearLocalSensorOverrides(): void {
    this.localLineOverride = false;
    this.localUltrasonicOverride = false;
  }

  public setLocalExpansionInput(pin: 0 | 1 | 2, value: number): void {
    this.localExpInputs[pin] = value;
  }

  public reset(): void {
    this.headlightLeft = 0;
    this.headlightRight = 0;
    this.rgbLeds = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    this.stopBuzzer(0);
    this.trigPrevHigh = false;
    this.trigRiseUs = 0;
    this.ultrasonicLastReadCm = null;
    this.expOutputValues = [0, 0, 0];
    this.lastIrCode = null;
    this.lastIrTimeMs = null;
    if (this.controlView) {
      this.lastIrSeq = Atomics.load(this.controlView, SAB_SLOTS.MAQUEEN_IR_SEQ);
    }
    this.gpio.setIdleLevel(MAQUEEN_LITE_V4_2_PINS.IR_RECEIVER, 1);
    this.gpio.setIdleLevel(MAQUEEN_LITE_V4_2_PINS.ULTRASONIC_ECHO, 0);
  }

  public stopBuzzer(simTimeMs: number): void {
    this.buzzerActive = false;
    this.buzzerFreqHz = 0;
    this.emitAudio?.({
      source: 'maqueen_buzzer',
      action: 'stop',
      frequencyHz: 0,
      durationMs: 0,
      volume: 0,
      simTimeMs,
    });
  }

  private readSlot(slot: number, fallback: number): number {
    if (this.controlView) {
      return Atomics.load(this.controlView, slot);
    }
    return fallback;
  }

  public getLineLeft(): 0 | 1 {
    if (!this.localLineOverride && this.envProviders.getLineSensors) {
      return this.envProviders.getLineSensors().left;
    }
    return this.readSlot(SAB_SLOTS.MAQUEEN_LINE_LEFT, this.localLineLeft) ? 1 : 0;
  }

  public getLineRight(): 0 | 1 {
    if (!this.localLineOverride && this.envProviders.getLineSensors) {
      return this.envProviders.getLineSensors().right;
    }
    return this.readSlot(SAB_SLOTS.MAQUEEN_LINE_RIGHT, this.localLineRight) ? 1 : 0;
  }

  public getUltrasonicDistanceCm(): number | null {
    if (!this.config.ultrasonicAttached) return null;
    if (!this.localUltrasonicOverride && this.envProviders.getUltrasonicDistanceCm) {
      return this.envProviders.getUltrasonicDistanceCm();
    }
    const mm = this.readSlot(
      SAB_SLOTS.MAQUEEN_ULTRASONIC_MM,
      this.localUltrasonicCm === null ? -1 : Math.round(this.localUltrasonicCm * 10)
    );
    if (mm < 0) return null;
    return mm / 10;
  }

  /**
   * Queue a genuine 32-bit active-low NEC IR pulse train onto P16.
   * Protocol: 9000 us LOW leader + 4500 us HIGH space + 32 bits LSB-first
   * (addr=0x00, ~addr=0xFF, cmd, ~cmd) + 562 us LOW stop mark.
   */
  public triggerNECIrCode(commandByte: number, simTimeUs: number): void {
    const cmd = commandByte & 0xff;
    this.lastIrCode = cmd;
    this.lastIrTimeMs = Math.floor(simTimeUs / 1000);

    const pin = MAQUEEN_LITE_V4_2_PINS.IR_RECEIVER;
    this.gpio.clearWaveforms(pin);
    this.gpio.setIdleLevel(pin, 1);

    let t = simTimeUs + 100; // tiny 100 us lead-in
    // Leader: 9000 us LOW + 4500 us HIGH
    this.gpio.schedulePulse(pin, t, 9000, 0);
    t += 9000;
    this.gpio.schedulePulse(pin, t, 4500, 1);
    t += 4500;

    // 4 bytes LSB-first: addr (0x00), ~addr (0xFF), cmd, ~cmd
    const frameBytes = [0x00, 0xff, cmd, (~cmd) & 0xff];
    for (const byte of frameBytes) {
      for (let bit = 0; bit < 8; bit++) {
        const isOne = ((byte >> bit) & 1) === 1;
        this.gpio.schedulePulse(pin, t, 562, 0);
        t += 562;
        const spaceUs = isOne ? 1687 : 562;
        this.gpio.schedulePulse(pin, t, spaceUs, 1);
        t += spaceUs;
      }
    }

    // Trailing 562 us LOW stop bit
    this.gpio.schedulePulse(pin, t, 562, 0);

    this.emitEvent?.(
      'sensor',
      'info',
      `NEC IR Remote sent command 0x${cmd.toString(16).padStart(2, '0').toUpperCase()} (${cmd}) on P16`
    );
  }

  /**
   * Called every fixed dtUs tick by SimulationEngine to poll live SAB hardware config
   * toggles (Buzzer Switch, HC-SR04, Servos, Gravity) and NEC IR button presses.
   */
  public tick(simTimeUs: number): void {
    if (!this.controlView) return;

    // Live hardware config sync (allows toggling Buzzer P0 switch etc. mid-run!)
    const packedFlags = Atomics.load(this.controlView, SAB_SLOTS.MAQUEEN_HW_FLAGS);
    if (packedFlags !== this.lastPackedHwFlags) {
      const updated = unpackHardwareConfigFlags(packedFlags, this.config.profileId);
      this.setConfig(updated, false);
    }

    const seq = Atomics.load(this.controlView, SAB_SLOTS.MAQUEEN_IR_SEQ);
    if (seq > this.lastIrSeq) {
      this.lastIrSeq = seq;
      const code = Atomics.load(this.controlView, SAB_SLOTS.MAQUEEN_IR_CODE);
      if (code >= 0 && code <= 255) {
        this.triggerNECIrCode(code, simTimeUs);
      }
    }
  }

  private attachPinHooks(): void {
    // Line tracking sensors on P13 (left) and P14 (right)
    this.gpio.bindExternalDigitalInput(MAQUEEN_LITE_V4_2_PINS.LINE_LEFT, () =>
      this.getLineLeft()
    );
    this.gpio.bindExternalDigitalInput(MAQUEEN_LITE_V4_2_PINS.LINE_RIGHT, () =>
      this.getLineRight()
    );

    // Gravity expansion digital/analog inputs on P0, P1, P2
    const expPins: Array<[0 | 1 | 2, number]> = [
      [0, SAB_SLOTS.EXP_P0_INPUT],
      [1, SAB_SLOTS.EXP_P1_INPUT],
      [2, SAB_SLOTS.EXP_P2_INPUT],
    ];
    for (const [pin, slot] of expPins) {
      this.gpio.bindExternalDigitalInput(pin, () => {
        const expType = this.getExpansionType(pin);
        if (expType === 'digital_in') {
          return this.readSlot(slot, this.localExpInputs[pin]) ? 1 : 0;
        }
        if (expType === 'analog_in') {
          return this.readSlot(slot, this.localExpInputs[pin]) >= 512 ? 1 : 0;
        }
        return null;
      });
      this.gpio.bindExternalAnalogInput(pin, () => {
        const expType = this.getExpansionType(pin);
        if (expType === 'analog_in') {
          return this.readSlot(slot, this.localExpInputs[pin]);
        }
        if (expType === 'digital_in') {
          return this.readSlot(slot, this.localExpInputs[pin]) ? 1023 : 0;
        }
        return null;
      });
    }

    // Direct pin write listener for Headlights (P8/P12), Buzzer (P0), Ultrasonic TRIG (P1), Gravity Outputs
    this.gpio.onPinWrite((pin, state, simTimeUs) => {
      this.handlePinWrite(pin, state, simTimeUs);
    });

    // NeoPixel listener for 4x RGB ambient underglow LEDs on P15
    this.gpio.onNeoPixelWrite((pin, pixels) => {
      if (pin === MAQUEEN_LITE_V4_2_PINS.RGB_NEOPIXEL) {
        this.rgbLeds = [0, 1, 2, 3].map((i) =>
          pixels[i] ? [pixels[i][0], pixels[i][1], pixels[i][2]] : [0, 0, 0]
        );
      } else {
        this.emitEvent?.(
          'gpio',
          'warn',
          `NeoPixel written to P${pin}, but Maqueen Lite 4.2 RGB LEDs are wired to P15.`
        );
      }
    });
  }

  private getExpansionType(pin: 0 | 1 | 2) {
    if (pin === 0) return this.config.expansion.p0;
    if (pin === 1) return this.config.expansion.p1;
    return this.config.expansion.p2;
  }

  private handlePinWrite(pin: number, state: PinSnapshot, simTimeUs: number): void {
    // Left / Right Headlights (P8, P12)
    if (pin === MAQUEEN_LITE_V4_2_PINS.LED_LEFT) {
      this.headlightLeft = state.mode === 'pwm_out' ? state.analogValue / 1023 : state.digitalValue;
      return;
    }
    if (pin === MAQUEEN_LITE_V4_2_PINS.LED_RIGHT) {
      this.headlightRight =
        state.mode === 'pwm_out' ? state.analogValue / 1023 : state.digitalValue;
      return;
    }

    // Track Gravity Expansion outputs on P0, P1, P2
    if (pin === 0 || pin === 1 || pin === 2) {
      const expType = this.getExpansionType(pin);
      if (expType === 'digital_out') {
        this.expOutputValues[pin] = state.digitalValue;
      } else if (expType === 'pwm_out') {
        this.expOutputValues[pin] = state.analogValue;
      }
    }

    // Onboard Passive Buzzer on P0 (gated by physical slide switch!)
    if (pin === MAQUEEN_LITE_V4_2_PINS.BUZZER) {
      if (this.config.buzzerSwitchOn && this.config.expansion.p0 !== 'none') {
        this.emitEvent?.(
          'conflict',
          'warn',
          `P0 write while BOTH Maqueen Buzzer Switch is ON and Gravity P0 (${this.config.expansion.p0}) is attached.`
        );
      }

      if (!this.config.buzzerSwitchOn) {
        if (this.buzzerActive) this.stopBuzzer(Math.floor(simTimeUs / 1000));
        return;
      }

      if (state.mode === 'pwm_out' && state.analogValue > 0 && state.analogValue < 1023) {
        const freqHz = Math.round(1_000_000 / Math.max(256, state.pwmPeriodUs));
        this.buzzerActive = true;
        this.buzzerFreqHz = freqHz;
        this.emitAudio?.({
          source: 'maqueen_buzzer',
          action: 'tone',
          frequencyHz: freqHz,
          durationMs: 0, // driven continuously until P0 PWM stops
          volume: 0.65,
          simTimeMs: Math.floor(simTimeUs / 1000),
        });
      } else {
        this.stopBuzzer(Math.floor(simTimeUs / 1000));
      }
      return;
    }

    // HC-SR04 Ultrasonic TRIG on P1
    if (pin === MAQUEEN_LITE_V4_2_PINS.ULTRASONIC_TRIG) {
      if (!this.config.ultrasonicAttached) {
        this.trigPrevHigh = false;
        return;
      }
      if (this.config.expansion.p1 !== 'none' || this.config.expansion.p2 !== 'none') {
        this.emitEvent?.(
          'conflict',
          'warn',
          'HC-SR04 triggered on P1 while Gravity expansion is attached to P1/P2.'
        );
      }

      if (state.digitalValue === 1) {
        this.trigPrevHigh = true;
        this.trigRiseUs = simTimeUs;
      } else if (this.trigPrevHigh && state.digitalValue === 0) {
        this.trigPrevHigh = false;
        const pulseWidthUs = simTimeUs - this.trigRiseUs;
        // Accept both strict >= 8 us trigger pulses and immediate back-to-back MakeCode-style triggers
        if (pulseWidthUs >= 0) {
          this.fireUltrasonicEcho(simTimeUs);
        }
      }
    }
  }

  private fireUltrasonicEcho(simTimeUs: number): void {
    const distCm = this.getUltrasonicDistanceCm();
    const echoPin = MAQUEEN_LITE_V4_2_PINS.ULTRASONIC_ECHO;
    this.gpio.clearWaveforms(echoPin);
    this.gpio.setIdleLevel(echoPin, 0);

    // HC-SR04 valid range: 2 cm .. 400 cm; out-of-range produces no echo (timeout -2)
    if (distCm === null || distCm < 2 || distCm > 400) {
      this.ultrasonicLastReadCm = null;
      return;
    }

    this.ultrasonicLastReadCm = Math.round(distCm * 10) / 10;
    // Speed of sound ~343 m/s -> 58.3 us per cm round-trip
    const echoDurationUs = Math.round(distCm * 58.3);
    // HC-SR04 emits 8x40kHz burst (~450 us) before raising ECHO HIGH
    this.gpio.schedulePulse(echoPin, simTimeUs + 450, echoDurationUs, 1);
  }

  public getSnapshot(): MaqueenSnapshot {
    const getExpVal = (pin: 0 | 1 | 2, slot: number): number => {
      const t = this.getExpansionType(pin);
      if (t === 'digital_in' || t === 'analog_in') {
        return this.readSlot(slot, this.localExpInputs[pin]);
      }
      if (t === 'digital_out' || t === 'pwm_out') {
        return this.expOutputValues[pin];
      }
      return 0;
    };

    return {
      config: {
        ...this.config,
        expansion: { ...this.config.expansion },
      },
      conflicts: detectHardwareConfigConflicts(this.config),
      leftMotor: this.coprocessor.getLeftMotor(),
      rightMotor: this.coprocessor.getRightMotor(),
      headlightLeft: this.headlightLeft,
      headlightRight: this.headlightRight,
      rgbLeds: this.rgbLeds.map(([r, g, b]) => [r, g, b]),
      buzzerActive: this.buzzerActive,
      buzzerFreqHz: this.buzzerFreqHz,
      lineLeft: this.getLineLeft(),
      lineRight: this.getLineRight(),
      ultrasonicDistanceCm: this.getUltrasonicDistanceCm(),
      ultrasonicLastReadCm: this.ultrasonicLastReadCm,
      servo1Angle: this.coprocessor.getServo1Angle(),
      servo2Angle: this.coprocessor.getServo2Angle(),
      lastIrCode: this.lastIrCode,
      lastIrTimeMs: this.lastIrTimeMs,
      expansionStates: {
        p0: { type: this.config.expansion.p0, value: getExpVal(0, SAB_SLOTS.EXP_P0_INPUT) },
        p1: { type: this.config.expansion.p1, value: getExpVal(1, SAB_SLOTS.EXP_P1_INPUT) },
        p2: { type: this.config.expansion.p2, value: getExpVal(2, SAB_SLOTS.EXP_P2_INPUT) },
        externalI2CValue: this.config.expansion.externalI2CDevice
          ? this.externalI2C.getValue()
          : null,
      },
    };
  }
}
