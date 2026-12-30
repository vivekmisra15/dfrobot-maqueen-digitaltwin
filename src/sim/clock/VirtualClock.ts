import { RUN_STATE, SAB_SLOTS } from '../runtime/RuntimeProtocol';

export type TickCallback = (dtUs: number, simTimeUs: number) => void;
export type SnapshotCallback = (force?: boolean) => void;

export interface VirtualClockOptions {
  /** Fixed simulation quantum in microseconds (default 2000 us = 2 ms). */
  dtUs?: number;
  /** Optional SharedArrayBuffer Int32 view for live Pause/Stop/Speed control. */
  controlView?: Int32Array | null;
  /** If true, never sleeps wall-clock time (ideal for headless deterministic tests). */
  headless?: boolean;
  /** Maximum virtual microseconds allowed in headless mode before safety stop. */
  maxHeadlessSimUs?: number;
  /** Callback run on every fixed simulation tick. */
  onTick?: TickCallback;
  /** Callback run periodically while Paused so live SAB toggles (physics, sensors, reset pose) apply immediately. */
  onPausedPoll?: (simTimeUs: number) => void;
  /** Callback fired when clock transitions between running and paused during Single-Step. */
  onPauseStateChange?: (paused: boolean) => void;
  /** Callback to publish throttled 60 Hz snapshots to the UI. */
  onSnapshot?: SnapshotCallback;
}

/**
 * Deterministic microsecond Virtual Clock.
 * Advances simulated time in fixed dtUs slices so Python execution, background
 * hardware animations (display.scroll, music), waveforms, and physics stay locked together.
 */
export class VirtualClock {
  public readonly dtUs: number;
  private simTimeUs = 0;
  private readonly controlView: Int32Array | null;
  private readonly headless: boolean;
  private readonly maxHeadlessSimUs: number;
  private readonly onTick?: TickCallback;
  private readonly onPausedPoll?: (simTimeUs: number) => void;
  private readonly onPauseStateChange?: (paused: boolean) => void;
  private readonly onSnapshot?: SnapshotCallback;

  private lastWallMs = 0;
  private lastSnapshotWallMs = 0;
  private wallBudgetMs = 0;
  private loopCheckpointCounter = 0;
  private pauseOnNextLine = false;
  private stopUnwinding = false;
  private unwindBudget = 500;

  constructor(options: VirtualClockOptions = {}) {
    this.dtUs = options.dtUs ?? 2000;
    this.controlView = options.controlView ?? null;
    this.headless = options.headless ?? false;
    this.maxHeadlessSimUs = options.maxHeadlessSimUs ?? 60_000_000; // 60s virtual safety cap
    this.onTick = options.onTick;
    this.onPausedPoll = options.onPausedPoll;
    this.onPauseStateChange = options.onPauseStateChange;
    this.onSnapshot = options.onSnapshot;
    this.reset();
  }

  public reset(): void {
    this.simTimeUs = 0;
    this.lastWallMs = performance.now();
    this.lastSnapshotWallMs = this.lastWallMs;
    this.wallBudgetMs = 0;
    this.loopCheckpointCounter = 0;
    this.pauseOnNextLine = false;
    this.stopUnwinding = false;
    this.unwindBudget = 500;
  }

  public getTimeUs(): number {
    return this.simTimeUs;
  }

  public getTimeMs(): number {
    return Math.floor(this.simTimeUs / 1000);
  }

  public getSpeedPercent(): number {
    if (this.headless) return 0;
    if (!this.controlView) return 100;
    const sp = Atomics.load(this.controlView, SAB_SLOTS.SPEED_PERCENT);
    return sp > 0 ? sp : 100;
  }

  /**
   * Check whether the user requested Pause or Stop.
   * Blocks cleanly inside Atomics.wait while paused (0% CPU).
   * Returns 'stop' if the VM should unwind cleanly.
   */
  public checkControl(): 'ok' | 'stop' {
    if (this.stopUnwinding) {
      if (this.unwindBudget > 0) {
        this.unwindBudget--;
        return 'ok';
      }
      return 'stop';
    }

    if (this.headless) {
      if (this.simTimeUs > this.maxHeadlessSimUs) {
        this.stopUnwinding = true;
        return 'stop';
      }
      if (this.controlView) {
        const state = Atomics.load(this.controlView, SAB_SLOTS.RUN_STATE);
        if (state === RUN_STATE.STOP_REQUESTED) {
          this.stopUnwinding = true;
          return 'stop';
        }
      }
      return 'ok';
    }

    if (!this.controlView) {
      return 'ok';
    }

    let notifiedPaused = false;
    while (true) {
      const state = Atomics.load(this.controlView, SAB_SLOTS.RUN_STATE);
      if (state === RUN_STATE.STOP_REQUESTED) {
        this.pauseOnNextLine = false;
        this.stopUnwinding = true;
        return 'stop';
      }
      if (state === RUN_STATE.STEP_ONCE) {
        // Consume one step: allow this statement (including any sleep()) to complete,
        // then automatically re-enter PAUSED at the very next statement/loop checkpoint!
        this.pauseOnNextLine = true;
        Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.RUNNING);
        if (notifiedPaused) {
          this.onPauseStateChange?.(false);
        }
        this.lastWallMs = performance.now();
        this.wallBudgetMs = 0;
        return 'ok';
      }
      if (state === RUN_STATE.PAUSED) {
        if (!notifiedPaused) {
          notifiedPaused = true;
          this.onPauseStateChange?.(true);
          this.onPausedPoll?.(this.simTimeUs);
          this.onSnapshot?.(true);
        }
        const wake = Atomics.load(this.controlView, SAB_SLOTS.WAKE_SIGNAL);
        const waitRes = Atomics.wait(this.controlView, SAB_SLOTS.WAKE_SIGNAL, wake, 50);
        this.lastWallMs = performance.now();
        this.wallBudgetMs = 0;
        if (waitRes !== 'timed-out') {
          this.onPausedPoll?.(this.simTimeUs);
          this.onSnapshot?.(true);
        }
        continue;
      }
      if (notifiedPaused) {
        this.onPauseStateChange?.(false);
      }
      return 'ok';
    }
  }

  /**
   * Called at the start of every instrumented Python statement/branch line.
   * Zero overhead during free running; cleanly pauses before each next line during Single-Step!
   */
  public lineCheckpoint(): 'ok' | 'stop' {
    if (this.pauseOnNextLine && this.controlView && !this.headless) {
      this.pauseOnNextLine = false;
      Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.PAUSED);
    }
    return this.checkControl();
  }

  /**
   * Called on loop iterations (`while` / `for`) to keep bare infinite loops
   * stoppable, pausable, single-steppable, and synchronized with virtual time.
   */
  public loopCheckpoint(): 'ok' | 'stop' {
    if (this.pauseOnNextLine && this.controlView && !this.headless) {
      this.pauseOnNextLine = false;
      Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.PAUSED);
      return this.checkControl();
    }
    this.loopCheckpointCounter++;
    // Advance a small virtual CPU quantum every 20 iterations so tight loops
    // without sleep() still advance background hardware and remain responsive.
    if (this.loopCheckpointCounter >= 20) {
      this.loopCheckpointCounter = 0;
      return this.advanceUs(this.dtUs);
    }
    return this.checkControl();
  }

  /**
   * Advance virtual time by `durationUs` microseconds in fixed `dtUs` steps,
   * pacing against wall-clock time according to SPEED_PERCENT.
   */
  public advanceUs(durationUs: number): 'ok' | 'stop' {
    if (durationUs <= 0) {
      return this.checkControl();
    }

    let remaining = durationUs;
    while (remaining > 0) {
      if (this.checkControl() === 'stop') {
        return 'stop';
      }

      const step = Math.min(remaining, this.dtUs);
      this.simTimeUs += step;
      remaining -= step;

      this.onTick?.(step, this.simTimeUs);

      if (!this.headless) {
        this.paceWallClock(step);
      }
    }

    this.maybePublishSnapshot(false);
    return 'ok';
  }

  private paceWallClock(stepUs: number): void {
    const speedPct = this.getSpeedPercent();
    if (speedPct <= 0) return;

    const targetWallMs = (stepUs / 1000) * (100 / speedPct);
    this.wallBudgetMs += targetWallMs;

    const now = performance.now();
    const elapsed = now - this.lastWallMs;
    this.lastWallMs = now;
    this.wallBudgetMs -= elapsed;

    this.maybePublishSnapshot(false);

    // Only sleep when accumulated wall budget reaches >= 4 ms to keep Atomics overhead low.
    if (this.wallBudgetMs >= 4 && this.controlView) {
      const sleepMs = Math.min(Math.floor(this.wallBudgetMs), 16);
      const wake = Atomics.load(this.controlView, SAB_SLOTS.WAKE_SIGNAL);
      Atomics.wait(this.controlView, SAB_SLOTS.WAKE_SIGNAL, wake, sleepMs);
      const after = performance.now();
      this.wallBudgetMs -= after - now;
      this.lastWallMs = after;
    }

    // Clamp runaway negative lag if tab was backgrounded.
    if (this.wallBudgetMs < -100) {
      this.wallBudgetMs = 0;
    }
  }

  private maybePublishSnapshot(force: boolean): void {
    if (!this.onSnapshot) return;
    if (force) {
      this.lastSnapshotWallMs = performance.now();
      this.onSnapshot(true);
      return;
    }
    const now = performance.now();
    if (now - this.lastSnapshotWallMs >= 16) {
      this.lastSnapshotWallMs = now;
      this.onSnapshot(false);
    }
  }
}
