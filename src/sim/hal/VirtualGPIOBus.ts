import type { VirtualClock } from '../clock/VirtualClock';
import type { HardwareEvent, PinMode, PinSnapshot } from '../runtime/RuntimeProtocol';

export const LED_MATRIX_SHARED_PINS = new Set([3, 4, 6, 7, 9, 10]);

export interface ScheduledPulse {
  startUs: number;
  endUs: number;
  level: 0 | 1;
}

export type PinWriteListener = (
  pin: number,
  state: PinSnapshot,
  simTimeUs: number
) => void;

export type NeoPixelListener = (
  pin: number,
  pixels: Array<[number, number, number]>,
  simTimeUs: number
) => void;

export type EventLogger = (
  category: HardwareEvent['category'],
  severity: HardwareEvent['severity'],
  message: string
) => void;

/**
 * Virtual GPIO / PWM / Waveform / NeoPixel bus for BBC micro:bit V2 pins P0..P20.
 * Designed so Maqueen Lite 4.2 peripherals (Phase 2) attach cleanly via listeners & hooks.
 */
export class VirtualGPIOBus {
  private readonly pins: PinSnapshot[] = [];
  private readonly waveforms = new Map<number, ScheduledPulse[]>();
  private readonly idleLevels = new Map<number, 0 | 1>();
  private readonly neopixels = new Map<number, Array<[number, number, number]>>();
  private readonly externalDigitalInputs = new Map<number, () => 0 | 1 | null>();
  private readonly externalAnalogInputs = new Map<number, () => number | null>();
  private readonly pinWriteListeners: PinWriteListener[] = [];
  private readonly neoPixelListeners: NeoPixelListener[] = [];
  private displayActiveCheck: () => boolean = () => true;
  private logEvent?: EventLogger;

  constructor(logEvent?: EventLogger) {
    this.logEvent = logEvent;
    this.reset();
  }

  public reset(): void {
    this.pins.length = 0;
    for (let i = 0; i <= 20; i++) {
      this.pins.push({
        id: i,
        mode: i === 19 || i === 20 ? 'i2c' : 'unused',
        digitalValue: 0,
        analogValue: 0,
        pwmPeriodUs: 20000,
        touched: false,
      });
    }
    this.waveforms.clear();
    this.idleLevels.clear();
    this.neopixels.clear();
  }

  public setDisplayActiveCheck(fn: () => boolean): void {
    this.displayActiveCheck = fn;
  }

  public setEventLogger(logger: EventLogger): void {
    this.logEvent = logger;
  }

  public onPinWrite(listener: PinWriteListener): () => void {
    this.pinWriteListeners.push(listener);
    return () => {
      const idx = this.pinWriteListeners.indexOf(listener);
      if (idx >= 0) this.pinWriteListeners.splice(idx, 1);
    };
  }

  public onNeoPixelWrite(listener: NeoPixelListener): () => void {
    this.neoPixelListeners.push(listener);
    return () => {
      const idx = this.neoPixelListeners.indexOf(listener);
      if (idx >= 0) this.neoPixelListeners.splice(idx, 1);
    };
  }

  public bindExternalDigitalInput(pin: number, provider: () => 0 | 1 | null): void {
    this.externalDigitalInputs.set(pin, provider);
  }

  public bindExternalAnalogInput(pin: number, provider: () => number | null): void {
    this.externalAnalogInputs.set(pin, provider);
  }

  public setIdleLevel(pin: number, level: 0 | 1): void {
    this.idleLevels.set(pin, level);
  }

  /**
   * Schedule a virtual digital pulse on `pin` (used by HC-SR04 echo on P2 and NEC IR on P16).
   */
  public schedulePulse(pin: number, startUs: number, durationUs: number, level: 0 | 1): void {
    const list = this.waveforms.get(pin) ?? [];
    list.push({ startUs, endUs: startUs + durationUs, level });
    list.sort((a, b) => a.startUs - b.startUs);
    this.waveforms.set(pin, list);
  }

  public clearWaveforms(pin: number): void {
    this.waveforms.delete(pin);
  }

  private assertPin(pin: number): PinSnapshot {
    if (pin < 0 || pin > 20 || !Number.isInteger(pin)) {
      throw new RangeError(`Invalid micro:bit pin: P${pin}`);
    }
    return this.pins[pin];
  }

  private warnIfDisplayConflict(pin: number): void {
    if (LED_MATRIX_SHARED_PINS.has(pin) && this.displayActiveCheck()) {
      this.logEvent?.(
        'conflict',
        'warn',
        `Pin P${pin} is shared with the 5×5 LED matrix while display.is_on() is True. Call display.off() before using P${pin} as GPIO.`
      );
    }
  }

  public writeDigital(pin: number, value: number, simTimeUs: number): void {
    const p = this.assertPin(pin);
    this.warnIfDisplayConflict(pin);
    const bit: 0 | 1 = value ? 1 : 0;
    p.mode = 'digital_out';
    p.digitalValue = bit;
    p.analogValue = bit ? 1023 : 0;
    for (const listener of this.pinWriteListeners) {
      listener(pin, { ...p }, simTimeUs);
    }
  }

  public readDigital(pin: number, simTimeUs: number): 0 | 1 {
    const p = this.assertPin(pin);
    this.warnIfDisplayConflict(pin);
    p.mode = 'digital_in';

    // Check active scheduled waveform first
    const pulses = this.waveforms.get(pin);
    if (pulses && pulses.length > 0) {
      const active = pulses.find((pl) => simTimeUs >= pl.startUs && simTimeUs < pl.endUs);
      if (active) {
        p.digitalValue = active.level;
        return active.level;
      }
    }

    const ext = this.externalDigitalInputs.get(pin);
    if (ext) {
      const v = ext();
      if (v !== null) {
        p.digitalValue = v;
        p.analogValue = v ? 1023 : 0;
        return v;
      }
    }

    const idle = this.idleLevels.get(pin);
    if (idle !== undefined) {
      p.digitalValue = idle;
      return idle;
    }

    return p.digitalValue;
  }

  public writeAnalog(pin: number, value: number, simTimeUs: number): void {
    const p = this.assertPin(pin);
    this.warnIfDisplayConflict(pin);
    const clamped = Math.max(0, Math.min(1023, Math.round(value)));
    p.mode = 'pwm_out';
    p.analogValue = clamped;
    p.digitalValue = clamped > 0 ? 1 : 0;
    for (const listener of this.pinWriteListeners) {
      listener(pin, { ...p }, simTimeUs);
    }
  }

  public readAnalog(pin: number): number {
    const p = this.assertPin(pin);
    this.warnIfDisplayConflict(pin);
    p.mode = 'analog_in';
    const ext = this.externalAnalogInputs.get(pin);
    if (ext) {
      const raw = ext();
      if (raw !== null) {
        const v = Math.max(0, Math.min(1023, Math.round(raw)));
        p.analogValue = v;
        p.digitalValue = v >= 512 ? 1 : 0;
        return v;
      }
    }
    return p.analogValue;
  }

  public setAnalogPeriodUs(pin: number, periodUs: number, simTimeUs = 0): void {
    const p = this.assertPin(pin);
    if (periodUs < 256) {
      this.logEvent?.('gpio', 'warn', `P${pin} PWM period ${periodUs} µs clamped to minimum 256 µs.`);
    }
    p.pwmPeriodUs = Math.max(256, Math.round(periodUs));
    // If PWM is currently active on this pin (e.g. live pitch sweep on P0 buzzer), notify listeners immediately
    if (p.mode === 'pwm_out' && p.analogValue > 0 && p.analogValue < 1023) {
      for (const listener of this.pinWriteListeners) {
        listener(pin, { ...p }, simTimeUs);
      }
    }
  }

  public setTouched(pin: number, touched: boolean): void {
    const p = this.assertPin(pin);
    p.touched = touched;
  }

  public isTouched(pin: number): boolean {
    const p = this.assertPin(pin);
    return p.touched;
  }

  public writeNeoPixel(pin: number, pixels: Array<[number, number, number]>, simTimeUs: number): void {
    const p = this.assertPin(pin);
    p.mode = 'neopixel';
    const copy = pixels.map(([r, g, b]) => [
      Math.max(0, Math.min(255, r | 0)),
      Math.max(0, Math.min(255, g | 0)),
      Math.max(0, Math.min(255, b | 0)),
    ] as [number, number, number]);
    this.neopixels.set(pin, copy);
    for (const listener of this.neoPixelListeners) {
      listener(pin, copy, simTimeUs);
    }
  }

  /**
   * Deterministic implementation of `machine.time_pulse_us(pin, pulse_level, timeout_us)`.
   * Advances VirtualClock directly to the scheduled pulse edges so microsecond-accurate
   * ultrasonic echoes (P2) and NEC IR pulse trains (P16) work identically at any playback speed.
   *
   * Returns:
   *   >= 0 : measured pulse duration in microseconds
   *   -1   : timeout waiting for pulse to end
   *   -2   : timeout waiting for pulse to start
   *   -999 : simulation stop requested
   */
  public measurePulseUs(
    pin: number,
    pulseLevel: 0 | 1,
    timeoutUs: number,
    clock: VirtualClock
  ): number {
    const p = this.assertPin(pin);
    p.mode = 'digital_in';
    const deadlineUs = clock.getTimeUs() + Math.max(0, timeoutUs);

    while (true) {
      const nowUs = clock.getTimeUs();
      const pulses = this.waveforms.get(pin);

      if (pulses && pulses.length > 0) {
        // Prune completely expired pulses
        while (pulses.length > 0 && pulses[0].endUs <= nowUs) {
          pulses.shift();
        }

        // Find next matching pulse at or after nowUs
        const matchIdx = pulses.findIndex(
          (pl) => pl.level === pulseLevel && pl.endUs > nowUs
        );

        if (matchIdx !== -1) {
          const pl = pulses[matchIdx];
          if (pl.startUs > deadlineUs) {
            const rem = Math.max(0, deadlineUs - nowUs);
            if (rem > 0 && clock.advanceUs(rem) === 'stop') return -999;
            return -2;
          }
          const waitStartUs = Math.max(0, pl.startUs - nowUs);
          if (waitStartUs > 0) {
            if (clock.advanceUs(waitStartUs) === 'stop') return -999;
          }
          const effectiveStart = Math.max(nowUs, pl.startUs);
          const duration = pl.endUs - effectiveStart;
          if (duration > timeoutUs) {
            if (clock.advanceUs(timeoutUs) === 'stop') return -999;
            return -1;
          }
          if (clock.advanceUs(duration) === 'stop') return -999;
          // Restore pin to its idle level after the pulse finishes
          p.digitalValue = this.idleLevels.get(pin) ?? (pulseLevel ? 0 : 1);
          // Consume this pulse
          pulses.splice(matchIdx, 1);
          return Math.round(duration);
        }
      }

      if (nowUs >= deadlineUs) {
        return -2;
      }

      // Advance by one fixed tick so asynchronous inputs (e.g. live NEC IR remote clicks)
      // arriving during a wait are immediately observed on the very next tick.
      const stepUs = Math.min(clock.dtUs, deadlineUs - nowUs);
      if (clock.advanceUs(stepUs) === 'stop') return -999;
    }
  }

  public getPinsSnapshot(): PinSnapshot[] {
    return this.pins.map((p) => ({ ...p }));
  }

  public getNeoPixelsSnapshot(): Record<number, Array<[number, number, number]>> {
    const result: Record<number, Array<[number, number, number]>> = {};
    for (const [pin, pixels] of this.neopixels.entries()) {
      result[pin] = pixels.map(([r, g, b]) => [r, g, b]);
    }
    return result;
  }

  public setPinMode(pin: number, mode: PinMode): void {
    this.assertPin(pin).mode = mode;
  }
}
