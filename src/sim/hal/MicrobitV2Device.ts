import {
  SAB_SLOTS,
  type AudioCommand,
  type HardwareEvent,
  type MicrobitV2Snapshot,
} from '../runtime/RuntimeProtocol';
import { textToScrollColumns } from './MicrobitFontAndImages';
import type { VirtualGPIOBus } from './VirtualGPIOBus';

interface DisplayAnimation {
  frames: number[][];       // Each frame is 25 brightness values 0..9
  delayUs: number;
  loop: boolean;
  clearOnEnd: boolean;
  frameIndex: number;
  elapsedUs: number;
}

interface MusicQueueItem {
  freqHz: number;
  durationUs: number;
  pin: number | null;       // null = no external pin (speaker only)
}

export type AudioEmitter = (cmd: AudioCommand) => void;
export type HardwareEventEmitter = (
  category: HardwareEvent['category'],
  severity: HardwareEvent['severity'],
  message: string
) => void;

export interface ArenaIMUProvider {
  getCompassHeading: () => number;
  getAccelOffsetMilliG: () => { x: number; y: number; shock: number };
}

/**
 * Virtual BBC micro:bit V2 onboard hardware model.
 * Supports background display animations (wait=False), background music playback,
 * V2 dual-output speaker + P0 audio routing, buttons/touch logo with monotonic press
 * tracking, IMU (accelerometer/compass/gestures), temperature, microphone, and radio.
 */
export class MicrobitV2Device {
  private readonly gpio: VirtualGPIOBus;
  private readonly controlView: Int32Array | null;
  private readonly emitAudio?: AudioEmitter;
  private readonly emitEvent?: HardwareEventEmitter;

  // Display state
  private displayPixels: number[] = new Array<number>(25).fill(0);
  private displayOn = true;
  private displayAnim: DisplayAnimation | null = null;

  // Buttons & Logo press tracking (independent pointers for was_pressed vs get_presses)
  private lastWasPressedA = 0;
  private lastWasPressedB = 0;
  private lastWasPressedLogo = 0;
  private lastGetPressesA = 0;
  private lastGetPressesB = 0;
  private lastGetPressesLogo = 0;

  // Local test overrides (used when no SharedArrayBuffer is attached, e.g., headless tests)
  private localInputs = new Int32Array(SAB_SLOTS.TOTAL_SLOTS);

  // Audio / Speaker / Music state
  private speakerOn = true;
  private volume = 128; // 0..255
  private speakerActiveFreqHz = 0;
  private activeToneRemainingUs = 0;
  private activeToneContinuous = false;
  private activeTonePin: number | null = null;
  private musicQueue: MusicQueueItem[] = [];
  private musicLoopQueue: MusicQueueItem[] = [];
  private musicLooping = false;

  // IMU & Gesture history
  private gestureHistory: string[] = [];
  private lastGesture = 'face up';
  private transientGestureRemainingUs = 0;
  private compassCalibrated = true;
  private arenaIMU: ArenaIMUProvider | null = null;
  private lastCollisionShockActive = false;

  // Microphone events
  private soundLoudThreshold = 128;
  private soundQuietThreshold = 64;
  private lastSoundEvent: 'loud' | 'quiet' = 'quiet';
  private soundEventHistory: Array<'loud' | 'quiet'> = [];

  // Radio state
  private radioOn = false;
  private radioGroup = 0;
  private radioInbox: Uint8Array[] = [];

  constructor(
    gpio: VirtualGPIOBus,
    controlView: Int32Array | null,
    emitAudio?: AudioEmitter,
    emitEvent?: HardwareEventEmitter
  ) {
    this.gpio = gpio;
    this.controlView = controlView;
    this.emitAudio = emitAudio;
    this.emitEvent = emitEvent;
    this.resetLocalDefaults();
    this.gpio.setDisplayActiveCheck(() => this.displayOn);
  }

  private resetLocalDefaults(): void {
    this.localInputs.fill(0);
    this.localInputs[SAB_SLOTS.ACCEL_Z] = -1024;
    this.localInputs[SAB_SLOTS.COMPASS_HEADING] = -1;
    this.localInputs[SAB_SLOTS.TEMPERATURE] = 21;
    this.localInputs[SAB_SLOTS.LIGHT_LEVEL] = 128;
    this.localInputs[SAB_SLOTS.PIN0_ANALOG_IN] = -1;
    this.localInputs[SAB_SLOTS.PIN1_ANALOG_IN] = -1;
    this.localInputs[SAB_SLOTS.PIN2_ANALOG_IN] = -1;
  }

  public setArenaIMUProvider(provider: ArenaIMUProvider | null): void {
    this.arenaIMU = provider;
  }

  public reset(): void {
    this.displayPixels = new Array<number>(25).fill(0);
    this.displayOn = true;
    this.displayAnim = null;

    const curA = this.readSlot(SAB_SLOTS.BUTTON_A_PRESSES);
    const curB = this.readSlot(SAB_SLOTS.BUTTON_B_PRESSES);
    const curLogo = this.readSlot(SAB_SLOTS.TOUCH_LOGO_PRESSES);
    this.lastWasPressedA = curA;
    this.lastWasPressedB = curB;
    this.lastWasPressedLogo = curLogo;
    this.lastGetPressesA = curA;
    this.lastGetPressesB = curB;
    this.lastGetPressesLogo = curLogo;

    this.speakerOn = true;
    this.volume = 128;
    this.speakerActiveFreqHz = 0;
    this.activeToneRemainingUs = 0;
    this.activeToneContinuous = false;
    this.activeTonePin = null;
    this.musicQueue = [];
    this.musicLoopQueue = [];
    this.musicLooping = false;

    this.gestureHistory = [];
    this.lastGesture = 'face up';
    this.transientGestureRemainingUs = 0;
    this.lastCollisionShockActive = false;
    this.soundEventHistory = [];
    this.lastSoundEvent = 'quiet';

    this.radioOn = false;
    this.radioGroup = 0;
    this.radioInbox = [];

    this.emitAudio?.({
      source: 'microbit_speaker',
      action: 'stop',
      frequencyHz: 0,
      durationMs: 0,
      volume: 0,
      simTimeMs: 0,
    });
  }

  private readSlot(slot: number): number {
    if (this.controlView) {
      return Atomics.load(this.controlView, slot);
    }
    return this.localInputs[slot];
  }

  /** Direct input injection for headless tests or non-SAB fallback mode. */
  public setLocalInput(slot: number, value: number): void {
    if (this.controlView) {
      Atomics.store(this.controlView, slot, value);
    } else {
      this.localInputs[slot] = value;
    }
  }

  public pressButton(which: 'a' | 'b' | 'logo'): void {
    if (which === 'a') {
      this.setLocalInput(SAB_SLOTS.BUTTON_A, 1);
      this.setLocalInput(SAB_SLOTS.BUTTON_A_PRESSES, this.readSlot(SAB_SLOTS.BUTTON_A_PRESSES) + 1);
    } else if (which === 'b') {
      this.setLocalInput(SAB_SLOTS.BUTTON_B, 1);
      this.setLocalInput(SAB_SLOTS.BUTTON_B_PRESSES, this.readSlot(SAB_SLOTS.BUTTON_B_PRESSES) + 1);
    } else {
      this.setLocalInput(SAB_SLOTS.TOUCH_LOGO, 1);
      this.setLocalInput(SAB_SLOTS.TOUCH_LOGO_PRESSES, this.readSlot(SAB_SLOTS.TOUCH_LOGO_PRESSES) + 1);
    }
  }

  public releaseButton(which: 'a' | 'b' | 'logo'): void {
    if (which === 'a') this.setLocalInput(SAB_SLOTS.BUTTON_A, 0);
    else if (which === 'b') this.setLocalInput(SAB_SLOTS.BUTTON_B, 0);
    else this.setLocalInput(SAB_SLOTS.TOUCH_LOGO, 0);
  }

  /**
   * Called on every fixed dtUs tick by VirtualClock.
   * Advances background display animations, background music, pin touch inputs,
   * gesture detection, and microphone threshold events.
   */
  public tick(dtUs: number, simTimeUs: number): void {
    this.syncInputs(dtUs);
    this.tickDisplayAnimation(dtUs);
    this.tickAudio(dtUs, simTimeUs);
  }

  private syncInputs(dtUs: number): void {
    // Sync edge pin touch / analog manual overrides
    this.gpio.setTouched(0, this.readSlot(SAB_SLOTS.PIN0_TOUCH) !== 0);
    this.gpio.setTouched(1, this.readSlot(SAB_SLOTS.PIN1_TOUCH) !== 0);
    this.gpio.setTouched(2, this.readSlot(SAB_SLOTS.PIN2_TOUCH) !== 0);

    // Sync gesture flags (hold transient gestures like shake for 300 ms so current_gesture() sees them)
    const gFlags = this.readSlot(SAB_SLOTS.GESTURE_FLAGS);
    if (gFlags !== 0) {
      if (this.controlView) {
        Atomics.store(this.controlView, SAB_SLOTS.GESTURE_FLAGS, 0);
      } else {
        this.localInputs[SAB_SLOTS.GESTURE_FLAGS] = 0;
      }
      this.transientGestureRemainingUs = 300_000;
      if (gFlags & 1) this.recordGesture('shake');
      if (gFlags & 2) this.recordGesture('freefall');
      if (gFlags & 4) this.recordGesture('3g');
      if (gFlags & 8) this.recordGesture('6g');
    } else if (this.arenaIMU) {
      const shock = this.arenaIMU.getAccelOffsetMilliG().shock;
      if (shock >= 600 && !this.lastCollisionShockActive) {
        this.lastCollisionShockActive = true;
        this.transientGestureRemainingUs = 300_000;
        this.recordGesture('shake');
      } else if (shock < 250) {
        this.lastCollisionShockActive = false;
      }

      if (this.transientGestureRemainingUs > 0) {
        this.transientGestureRemainingUs = Math.max(0, this.transientGestureRemainingUs - dtUs);
      } else {
        const orientation = this.computeOrientationGesture();
        if (orientation !== this.lastGesture) {
          this.recordGesture(orientation);
        }
      }
    } else if (this.transientGestureRemainingUs > 0) {
      this.transientGestureRemainingUs = Math.max(0, this.transientGestureRemainingUs - dtUs);
    } else {
      const orientation = this.computeOrientationGesture();
      if (orientation !== this.lastGesture) {
        this.recordGesture(orientation);
      }
    }

    // Sync microphone events
    const snd = this.readSlot(SAB_SLOTS.SOUND_LEVEL);
    if (snd >= this.soundLoudThreshold && this.lastSoundEvent !== 'loud') {
      this.lastSoundEvent = 'loud';
      this.soundEventHistory.push('loud');
    } else if (snd <= this.soundQuietThreshold && this.lastSoundEvent !== 'quiet') {
      this.lastSoundEvent = 'quiet';
      this.soundEventHistory.push('quiet');
    }
  }

  private recordGesture(g: string): void {
    this.lastGesture = g;
    this.gestureHistory.push(g);
    if (this.gestureHistory.length > 32) {
      this.gestureHistory.shift();
    }
  }

  private computeOrientationGesture(): string {
    const x = this.readSlot(SAB_SLOTS.ACCEL_X);
    const y = this.readSlot(SAB_SLOTS.ACCEL_Y);
    const z = this.readSlot(SAB_SLOTS.ACCEL_Z);
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const az = Math.abs(z);
    if (az >= ax && az >= ay) return z <= 0 ? 'face up' : 'face down';
    if (ax >= ay) return x < 0 ? 'left' : 'right';
    return y < 0 ? 'up' : 'down';
  }

  // ---------------- DISPLAY ----------------

  public setPixel(x: number, y: number, value: number): void {
    if (x < 0 || x > 4 || y < 0 || y > 4) return;
    this.displayAnim = null;
    this.displayPixels[y * 5 + x] = Math.max(0, Math.min(9, Math.round(value)));
  }

  public getPixel(x: number, y: number): number {
    if (x < 0 || x > 4 || y < 0 || y > 4) return 0;
    return this.displayPixels[y * 5 + x];
  }

  public clearDisplay(): void {
    this.displayAnim = null;
    this.displayPixels.fill(0);
  }

  public setDisplayOn(on: boolean): void {
    this.displayOn = on;
  }

  public isDisplayOn(): boolean {
    return this.displayOn;
  }

  public showFrames(
    frames: number[][],
    delayMs: number,
    loop: boolean,
    clearOnEnd: boolean
  ): number {
    if (frames.length === 0) return 0;
    this.displayPixels = frames[0].slice(0, 25);
    if (frames.length === 1 && !loop && !clearOnEnd) {
      this.displayAnim = null;
      return 0;
    }
    const delayUs = Math.max(10_000, Math.round(delayMs * 1000));
    this.displayAnim = {
      frames: frames.map((f) => f.slice(0, 25)),
      delayUs,
      loop,
      clearOnEnd,
      frameIndex: 0,
      elapsedUs: 0,
    };
    return frames.length * delayUs;
  }

  public startScroll(
    text: string,
    delayMs: number,
    loop: boolean,
    monospace: boolean
  ): number {
    if (!text) return 0;
    const cols = textToScrollColumns(text, monospace);
    if (cols.length < 5) return 0;
    const frames: number[][] = [];
    for (let start = 0; start <= cols.length - 5; start++) {
      const frame = new Array<number>(25).fill(0);
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          frame[y * 5 + x] = cols[start + x][y];
        }
      }
      frames.push(frame);
    }
    return this.showFrames(frames, delayMs, loop, true);
  }

  public isDisplayAnimating(): boolean {
    return this.displayAnim !== null;
  }

  private tickDisplayAnimation(dtUs: number): void {
    if (!this.displayAnim) return;
    this.displayAnim.elapsedUs += dtUs;
    while (this.displayAnim && this.displayAnim.elapsedUs >= this.displayAnim.delayUs) {
      this.displayAnim.elapsedUs -= this.displayAnim.delayUs;
      this.displayAnim.frameIndex++;
      if (this.displayAnim.frameIndex >= this.displayAnim.frames.length) {
        if (this.displayAnim.loop) {
          this.displayAnim.frameIndex = 0;
        } else {
          if (this.displayAnim.clearOnEnd) {
            this.displayPixels.fill(0);
          }
          this.displayAnim = null;
          return;
        }
      }
      this.displayPixels = this.displayAnim.frames[this.displayAnim.frameIndex].slice(0, 25);
    }
  }

  // ---------------- BUTTONS & LOGO ----------------

  public isButtonPressed(which: 'a' | 'b' | 'logo'): boolean {
    if (which === 'a') return this.readSlot(SAB_SLOTS.BUTTON_A) !== 0;
    if (which === 'b') return this.readSlot(SAB_SLOTS.BUTTON_B) !== 0;
    return this.readSlot(SAB_SLOTS.TOUCH_LOGO) !== 0;
  }

  public wasButtonPressed(which: 'a' | 'b' | 'logo'): boolean {
    if (which === 'a') {
      const cur = this.readSlot(SAB_SLOTS.BUTTON_A_PRESSES);
      const pressed = cur > this.lastWasPressedA;
      this.lastWasPressedA = cur;
      return pressed;
    }
    if (which === 'b') {
      const cur = this.readSlot(SAB_SLOTS.BUTTON_B_PRESSES);
      const pressed = cur > this.lastWasPressedB;
      this.lastWasPressedB = cur;
      return pressed;
    }
    const cur = this.readSlot(SAB_SLOTS.TOUCH_LOGO_PRESSES);
    const pressed = cur > this.lastWasPressedLogo;
    this.lastWasPressedLogo = cur;
    return pressed;
  }

  public getButtonPresses(which: 'a' | 'b' | 'logo'): number {
    if (which === 'a') {
      const cur = this.readSlot(SAB_SLOTS.BUTTON_A_PRESSES);
      const diff = Math.max(0, cur - this.lastGetPressesA);
      this.lastGetPressesA = cur;
      return diff;
    }
    if (which === 'b') {
      const cur = this.readSlot(SAB_SLOTS.BUTTON_B_PRESSES);
      const diff = Math.max(0, cur - this.lastGetPressesB);
      this.lastGetPressesB = cur;
      return diff;
    }
    const cur = this.readSlot(SAB_SLOTS.TOUCH_LOGO_PRESSES);
    const diff = Math.max(0, cur - this.lastGetPressesLogo);
    this.lastGetPressesLogo = cur;
    return diff;
  }

  // ---------------- AUDIO / SPEAKER / MUSIC ----------------

  public setSpeakerOn(on: boolean): void {
    this.speakerOn = on;
    if (!on) {
      this.speakerActiveFreqHz = 0;
      this.emitAudio?.({
        source: 'microbit_speaker',
        action: 'stop',
        frequencyHz: 0,
        durationMs: 0,
        volume: 0,
        simTimeMs: 0,
      });
    }
  }

  public isSpeakerOn(): boolean {
    return this.speakerOn;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(255, Math.round(vol)));
  }

  /**
   * Queue a sequence of tones (used by music.pitch and music.play).
   * Faithfully implements micro:bit V2 dual-output routing: drives both
   * the onboard V2 speaker (if speaker.is_on()) AND the specified pin (default P0).
   */
  public queueMusic(
    items: MusicQueueItem[],
    loop: boolean,
    simTimeUs: number
  ): number {
    this.stopMusic(simTimeUs);
    if (items.length === 0) return 0;

    this.musicQueue = items.map((i) => ({ ...i }));
    this.musicLoopQueue = loop ? items.map((i) => ({ ...i })) : [];
    this.musicLooping = loop;

    this.startNextMusicItem(simTimeUs);
    return items.reduce((acc, item) => acc + item.durationUs, 0);
  }

  public stopMusic(simTimeUs: number): void {
    this.musicQueue = [];
    this.musicLoopQueue = [];
    this.musicLooping = false;
    this.activeToneRemainingUs = 0;
    this.activeToneContinuous = false;
    this.speakerActiveFreqHz = 0;
    if (this.activeTonePin !== null) {
      this.gpio.writeAnalog(this.activeTonePin, 0, simTimeUs);
      this.activeTonePin = null;
    }
    this.emitAudio?.({
      source: 'microbit_speaker',
      action: 'stop',
      frequencyHz: 0,
      durationMs: 0,
      volume: 0,
      simTimeMs: Math.floor(simTimeUs / 1000),
    });
  }

  public isMusicPlaying(): boolean {
    return this.activeToneContinuous || this.activeToneRemainingUs > 0 || this.musicQueue.length > 0;
  }

  private getWallDurationMs(virtualDurationUs: number): number {
    if (virtualDurationUs <= 0) return 0;
    const speedPct = this.readSlot(SAB_SLOTS.SPEED_PERCENT);
    const effectiveSpeed = speedPct > 0 ? speedPct : 100;
    return Math.max(10, Math.round((virtualDurationUs / 1000) * (100 / effectiveSpeed)));
  }

  private startNextMusicItem(simTimeUs: number): void {
    if (this.musicQueue.length === 0) {
      if (this.musicLooping && this.musicLoopQueue.length > 0) {
        this.musicQueue = this.musicLoopQueue.map((i) => ({ ...i }));
      } else {
        this.speakerActiveFreqHz = 0;
        this.activeToneContinuous = false;
        if (this.activeTonePin !== null) {
          this.gpio.writeAnalog(this.activeTonePin, 0, simTimeUs);
          this.activeTonePin = null;
        }
        this.emitAudio?.({
          source: 'microbit_speaker',
          action: 'stop',
          frequencyHz: 0,
          durationMs: 0,
          volume: 0,
          simTimeMs: Math.floor(simTimeUs / 1000),
        });
        return;
      }
    }

    const next = this.musicQueue.shift()!;
    this.activeToneContinuous = next.durationUs <= 0;
    this.activeToneRemainingUs = next.durationUs > 0 ? next.durationUs : 0;
    this.activeTonePin = next.pin;

    const simTimeMs = Math.floor(simTimeUs / 1000);
    const durMs = this.getWallDurationMs(next.durationUs);

    if (next.freqHz > 0) {
      // Output to pin (default P0 -> drives Maqueen buzzer in Phase 2)
      if (next.pin !== null) {
        const periodUs = Math.max(256, Math.round(1_000_000 / next.freqHz));
        this.gpio.setAnalogPeriodUs(next.pin, periodUs);
        this.gpio.writeAnalog(next.pin, 512, simTimeUs);
      }
      // Output to micro:bit V2 onboard speaker
      if (this.speakerOn) {
        this.speakerActiveFreqHz = next.freqHz;
        this.emitAudio?.({
          source: 'microbit_speaker',
          action: 'tone',
          frequencyHz: next.freqHz,
          durationMs: durMs,
          volume: this.volume / 255,
          simTimeMs,
        });
      } else {
        this.speakerActiveFreqHz = 0;
      }
    } else {
      // Rest
      this.speakerActiveFreqHz = 0;
      if (next.pin !== null) {
        this.gpio.writeAnalog(next.pin, 0, simTimeUs);
      }
      this.emitAudio?.({
        source: 'microbit_speaker',
        action: 'stop',
        frequencyHz: 0,
        durationMs: 0,
        volume: 0,
        simTimeMs,
      });
    }
  }

  private tickAudio(dtUs: number, simTimeUs: number): void {
    if (this.activeToneContinuous || this.activeToneRemainingUs <= 0) return;
    this.activeToneRemainingUs -= dtUs;
    if (this.activeToneRemainingUs <= 0) {
      this.activeToneRemainingUs = 0;
      this.startNextMusicItem(simTimeUs);
    }
  }

  // ---------------- SENSORS ----------------

  public getAccelX(): number {
    const manual = this.readSlot(SAB_SLOTS.ACCEL_X);
    if (!this.arenaIMU) return manual;
    const dyn = this.arenaIMU.getAccelOffsetMilliG();
    return Math.max(-2000, Math.min(2000, manual + dyn.x + dyn.shock));
  }
  public getAccelY(): number {
    const manual = this.readSlot(SAB_SLOTS.ACCEL_Y);
    if (!this.arenaIMU) return manual;
    const dyn = this.arenaIMU.getAccelOffsetMilliG();
    return Math.max(-2000, Math.min(2000, manual + dyn.y));
  }
  public getAccelZ(): number {
    return this.readSlot(SAB_SLOTS.ACCEL_Z);
  }
  public getCurrentGesture(): string {
    return this.lastGesture;
  }
  public wasGesture(name: string): boolean {
    const idx = this.gestureHistory.indexOf(name);
    if (idx >= 0) {
      this.gestureHistory.splice(idx, 1);
      return true;
    }
    return false;
  }
  public getGestures(): string[] {
    const out = [...this.gestureHistory];
    this.gestureHistory = [];
    return out;
  }

  public getCompassHeading(): number {
    const manual = this.readSlot(SAB_SLOTS.COMPASS_HEADING);
    if (manual >= 0) {
      return ((manual % 360) + 360) % 360;
    }
    if (this.arenaIMU) {
      return this.arenaIMU.getCompassHeading();
    }
    return 0;
  }
  public isCompassCalibrated(): boolean {
    return this.compassCalibrated;
  }
  public calibrateCompass(): void {
    this.compassCalibrated = true;
  }

  public getTemperature(): number {
    return this.readSlot(SAB_SLOTS.TEMPERATURE);
  }

  public getLightLevel(): number {
    return Math.max(0, Math.min(255, this.readSlot(SAB_SLOTS.LIGHT_LEVEL)));
  }

  public getSoundLevel(): number {
    return Math.max(0, Math.min(255, this.readSlot(SAB_SLOTS.SOUND_LEVEL)));
  }

  public setSoundThreshold(event: 'loud' | 'quiet', value: number): void {
    const clamped = Math.max(0, Math.min(255, Math.round(value)));
    if (event === 'loud') this.soundLoudThreshold = clamped;
    else this.soundQuietThreshold = clamped;
  }

  public getCurrentSoundEvent(): 'loud' | 'quiet' {
    return this.lastSoundEvent;
  }

  public wasSoundEvent(event: 'loud' | 'quiet'): boolean {
    const idx = this.soundEventHistory.indexOf(event);
    if (idx >= 0) {
      this.soundEventHistory.splice(idx, 1);
      return true;
    }
    return false;
  }

  public getSoundEvents(): Array<'loud' | 'quiet'> {
    const out = [...this.soundEventHistory];
    this.soundEventHistory = [];
    return out;
  }

  public getManualPinAnalog(pin: number): number {
    if (pin === 0) return this.readSlot(SAB_SLOTS.PIN0_ANALOG_IN);
    if (pin === 1) return this.readSlot(SAB_SLOTS.PIN1_ANALOG_IN);
    if (pin === 2) return this.readSlot(SAB_SLOTS.PIN2_ANALOG_IN);
    return -1;
  }

  // ---------------- RADIO ----------------

  public setRadioOn(on: boolean): void {
    this.radioOn = on;
    this.emitEvent?.('radio', 'info', `Radio turned ${on ? 'ON' : 'OFF'}`);
  }

  public setRadioGroup(group: number): void {
    this.radioGroup = Math.max(0, Math.min(255, Math.round(group)));
  }

  public sendRadioBytes(data: Uint8Array, isString: boolean): void {
    if (!this.radioOn) return;
    const text = isString ? new TextDecoder().decode(data) : `[${Array.from(data).join(', ')}]`;
    this.emitEvent?.('radio', 'info', `Radio TX (group ${this.radioGroup}): ${text}`);
  }

  public injectRadioMessage(text: string): void {
    if (!this.radioOn) return;
    const encoded = new TextEncoder().encode(text);
    // micro:bit radio string format uses 3-byte header 0x01, 0x00, 0x01
    const packet = new Uint8Array(3 + encoded.length);
    packet[0] = 1;
    packet[1] = 0;
    packet[2] = 1;
    packet.set(encoded, 3);
    this.radioInbox.push(packet);
    this.emitEvent?.('radio', 'info', `Radio RX (group ${this.radioGroup}): "${text}"`);
  }

  public receiveRadioBytes(): Uint8Array | null {
    if (!this.radioOn || this.radioInbox.length === 0) return null;
    return this.radioInbox.shift() ?? null;
  }

  // ---------------- SNAPSHOT ----------------

  public getSnapshot(): MicrobitV2Snapshot {
    return {
      displayPixels: [...this.displayPixels],
      displayOn: this.displayOn,
      buttonA: this.isButtonPressed('a'),
      buttonB: this.isButtonPressed('b'),
      touchLogo: this.isButtonPressed('logo'),
      speakerOn: this.speakerOn,
      speakerActiveFreqHz: this.speakerActiveFreqHz,
      volume: this.volume,
      accelerometer: {
        x: this.getAccelX(),
        y: this.getAccelY(),
        z: this.getAccelZ(),
        gesture: this.lastGesture,
      },
      compassHeading: this.getCompassHeading(),
      temperature: this.getTemperature(),
      lightLevel: this.getLightLevel(),
      soundLevel: this.getSoundLevel(),
      radioOn: this.radioOn,
      radioGroup: this.radioGroup,
      pins: this.gpio.getPinsSnapshot(),
      neopixels: this.gpio.getNeoPixelsSnapshot(),
    };
  }
}
