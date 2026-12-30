import type { HardwareConfig } from '../sim/hal/BoardProfiles';
import type { PhysicsMode } from '../sim/physics/CalibrationProfiles';
import {
  createControlBuffer,
  initDefaultControlState,
  packHardwareConfigFlags,
  RUN_STATE,
  SAB_SLOTS,
  type AudioCommand,
  type ConsoleEntry,
  type ProjectFile,
  type RunStatus,
  type SensorSourceMode,
  type SimulationSnapshot,
  type WorkerCommand,
  type WorkerEvent,
} from '../sim/runtime/RuntimeProtocol';
import type { WorldSceneDefinition } from '../sim/world/WorldScene';
import {
  createWorldMutationBuffer,
  WorldMutationBus,
  type WorldMutationOp,
} from '../sim/world/WorldMutationBus';

export interface WorkerControllerHandlers {
  onReady: (sabEnabled: boolean) => void;
  onSnapshot: (snapshot: SimulationSnapshot) => void;
  onConsole: (entries: ConsoleEntry[]) => void;
  onAudio: (command: AudioCommand) => void;
  onStatus: (status: RunStatus, errorMessage?: string) => void;
}

/**
 * Main-thread coordinator for the Simulation Web Worker & SharedArrayBuffer.
 * Provides instant Pause/Resume/Stop/Input control plus a 250ms hard-terminate
 * backstop so no user code can ever leave the workbench stuck.
 */
export class WorkerController {
  private worker: Worker | null = null;
  private sab: SharedArrayBuffer | null = null;
  private controlView: Int32Array | null = null;
  private worldMutationSab: SharedArrayBuffer | null = null;
  private worldMutationBus: WorldMutationBus | null = null;
  private readonly handlers: WorkerControllerHandlers;
  private stopWatchdog: ReturnType<typeof setTimeout> | null = null;
  private pendingAfterStop: (() => void) | null = null;
  private currentStatus: RunStatus = 'idle';
  private activeRunId = 0;

  constructor(handlers: WorkerControllerHandlers) {
    this.handlers = handlers;
    this.spawnWorker();
  }

  public isSabEnabled(): boolean {
    return this.controlView !== null;
  }

  private spawnWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.sab = createControlBuffer();
    this.controlView = this.sab ? new Int32Array(this.sab) : null;
    this.worldMutationSab = createWorldMutationBuffer();
    this.worldMutationBus = this.worldMutationSab
      ? new WorldMutationBus(this.worldMutationSab)
      : null;

    this.worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), {
      type: 'module',
    });

    this.worker.onmessage = (e: MessageEvent<WorkerEvent>) => {
      const ev = e.data;
      if (ev.type === 'ready') {
        this.handlers.onReady(ev.sabEnabled);
        return;
      }

      // Drop stale console/audio/status events from superseded runs
      if (ev.runId !== 0 && ev.runId < this.activeRunId) {
        return;
      }

      switch (ev.type) {
        case 'snapshot':
          this.handlers.onSnapshot(ev.snapshot);
          break;
        case 'console':
          this.handlers.onConsole(ev.entries);
          break;
        case 'audio':
          this.handlers.onAudio(ev.command);
          break;
        case 'status':
          this.currentStatus = ev.status;
          if (ev.status !== 'running' && ev.status !== 'paused') {
            this.clearStopTimersAndContinue();
          }
          this.handlers.onStatus(ev.status, ev.errorMessage);
          break;
      }
    };

    this.worker.onerror = (err) => {
      this.handlers.onStatus('error', `Simulation Worker error: ${err.message}`);
    };

    this.send({ type: 'init', sab: this.sab, worldMutationSab: this.worldMutationSab });
  }

  private send(cmd: WorkerCommand): void {
    this.worker?.postMessage(cmd);
  }

  private wakeWorker(): void {
    if (!this.controlView) return;
    Atomics.add(this.controlView, SAB_SLOTS.WAKE_SIGNAL, 1);
    Atomics.notify(this.controlView, SAB_SLOTS.WAKE_SIGNAL);
  }

  private clearStopTimersAndContinue(): void {
    if (this.stopWatchdog) {
      clearTimeout(this.stopWatchdog);
      this.stopWatchdog = null;
    }
    const cb = this.pendingAfterStop;
    this.pendingAfterStop = null;
    cb?.();
  }

  public run(
    files: ProjectFile[],
    entryFile: string,
    speedPercent = 100,
    hardwareConfig: HardwareConfig,
    arenaScene?: WorldSceneDefinition,
    physicsMode?: PhysicsMode,
    sensorSourceMode?: SensorSourceMode,
    startPaused = false
  ): void {
    const startRun = () => {
      this.activeRunId++;
      this.currentStatus = startPaused ? 'paused' : 'running';
      this.send({
        type: 'run',
        runId: this.activeRunId,
        files,
        entryFile,
        speedPercent,
        hardwareConfig,
        arenaScene,
        physicsMode,
        sensorSourceMode,
        startPaused,
      });
    };
    if (this.currentStatus === 'running' || this.currentStatus === 'paused') {
      this.stop(startRun);
      return;
    }
    startRun();
  }

  /**
   * Execute a single Python statement/loop step while paused, or pause at the next statement if running.
   */
  public stepOnce(): void {
    if (!this.controlView) return;
    if (this.currentStatus === 'paused') {
      Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.STEP_ONCE);
      this.wakeWorker();
    } else if (this.currentStatus === 'running') {
      this.pause();
    }
  }

  public setArenaScene(arenaScene: WorldSceneDefinition, resetRobot = true): void {
    this.worldMutationBus?.clear();
    if (this.currentStatus === 'running' || this.currentStatus === 'paused') {
      this.stop(() => {
        this.send({ type: 'set_arena', arenaScene, resetRobot });
      });
      return;
    }
    this.send({ type: 'set_arena', arenaScene, resetRobot });
  }

  /**
   * Push an incremental 2D Arena edit (drag/add/delete obstacle, paint tape, move start pose, clear floor).
   * When Running or Paused with SAB active, writes directly to the lock-free SAB ring buffer so
   * sensors & collisions see the edit within <= 2 ms WITHOUT stopping the student's Python script!
   */
  public pushWorldMutation(
    op: WorldMutationOp,
    a = 0,
    b = 0,
    c = 0,
    d = 0,
    e = 0,
    f = 0
  ): void {
    if (
      this.worldMutationBus &&
      (this.currentStatus === 'running' || this.currentStatus === 'paused')
    ) {
      this.worldMutationBus.push(op, a, b, c, d, e, f);
      this.wakeWorker();
      return;
    }
    this.send({
      type: 'mutate_world',
      mutation: { op, a, b, c, d, e, f },
    });
  }

  public setPhysicsMode(physicsMode: PhysicsMode): void {
    this.writeSlot(SAB_SLOTS.PHYSICS_MODE, physicsMode === 'realistic' ? 1 : 0);
    this.wakeWorker();
    if (this.currentStatus !== 'running' && this.currentStatus !== 'paused') {
      this.send({ type: 'set_physics_mode', physicsMode });
    }
  }

  public setSensorSourceMode(sensorSourceMode: SensorSourceMode): void {
    this.writeSlot(
      SAB_SLOTS.SENSOR_SOURCE_MODE,
      sensorSourceMode === 'manual_bench' ? 1 : 0
    );
    this.wakeWorker();
    if (this.currentStatus !== 'running' && this.currentStatus !== 'paused') {
      this.send({ type: 'set_sensor_source_mode', sensorSourceMode });
    }
  }

  public resetPose(): void {
    if (this.controlView && (this.currentStatus === 'running' || this.currentStatus === 'paused')) {
      Atomics.add(this.controlView, SAB_SLOTS.RESET_POSE_SEQ, 1);
      this.wakeWorker();
      return;
    }
    this.send({ type: 'reset_pose' });
  }

  public setHardwareConfig(hardwareConfig: HardwareConfig): void {
    // Write packed bitmask to SAB so mid-run & paused toggles (e.g. P0 Buzzer switch, HC-SR04) apply within 2ms!
    this.writeSlot(SAB_SLOTS.MAQUEEN_HW_FLAGS, packHardwareConfigFlags(hardwareConfig));
    this.wakeWorker();
    if (this.currentStatus !== 'running' && this.currentStatus !== 'paused') {
      this.send({ type: 'set_hardware_config', hardwareConfig });
    }
  }

  public triggerIrRemote(code: number): void {
    if (this.controlView) {
      Atomics.store(this.controlView, SAB_SLOTS.MAQUEEN_IR_CODE, code & 0xff);
      Atomics.add(this.controlView, SAB_SLOTS.MAQUEEN_IR_SEQ, 1);
      this.wakeWorker();
    } else {
      this.send({ type: 'trigger_ir', code: code & 0xff });
    }
  }

  public pause(): void {
    if (!this.controlView || this.currentStatus !== 'running') return;
    Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.PAUSED);
    this.wakeWorker();
    this.currentStatus = 'paused';
    this.handlers.onStatus('paused');
  }

  public resume(): void {
    if (!this.controlView || this.currentStatus !== 'paused') return;
    Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.RUNNING);
    this.wakeWorker();
    this.currentStatus = 'running';
    this.handlers.onStatus('running');
  }

  public stop(afterStop?: () => void): void {
    if (this.stopWatchdog) {
      clearTimeout(this.stopWatchdog);
      this.stopWatchdog = null;
    }
    this.pendingAfterStop = afterStop ?? null;

    if (!this.controlView) {
      // No SAB: terminate & respawn cleanly
      this.activeRunId++;
      this.spawnWorker();
      this.currentStatus = 'stopped';
      this.handlers.onStatus('stopped');
      const cb = this.pendingAfterStop;
      this.pendingAfterStop = null;
      if (cb) setTimeout(cb, 60);
      return;
    }

    if (this.currentStatus !== 'running' && this.currentStatus !== 'paused') {
      this.clearStopTimersAndContinue();
      return;
    }

    Atomics.store(this.controlView, SAB_SLOTS.RUN_STATE, RUN_STATE.STOP_REQUESTED);
    this.wakeWorker();

    // Hard-terminate safety net if code blocks outside instrumentation > 350ms
    this.stopWatchdog = setTimeout(() => {
      if (this.currentStatus === 'running' || this.currentStatus === 'paused') {
        this.activeRunId++;
        this.spawnWorker();
        this.currentStatus = 'stopped';
        this.handlers.onStatus('stopped');
      }
      this.clearStopTimersAndContinue();
    }, 350);
  }

  public reset(preserve?: {
    speedPercent: number;
    hardwareConfig: HardwareConfig;
    physicsMode: PhysicsMode;
    sensorSourceMode: SensorSourceMode;
  }): void {
    const applyReset = () => {
      if (this.controlView) {
        initDefaultControlState(this.controlView);
        if (preserve) {
          Atomics.store(this.controlView, SAB_SLOTS.SPEED_PERCENT, preserve.speedPercent);
          Atomics.store(
            this.controlView,
            SAB_SLOTS.MAQUEEN_HW_FLAGS,
            packHardwareConfigFlags(preserve.hardwareConfig)
          );
          Atomics.store(
            this.controlView,
            SAB_SLOTS.PHYSICS_MODE,
            preserve.physicsMode === 'realistic' ? 1 : 0
          );
          Atomics.store(
            this.controlView,
            SAB_SLOTS.SENSOR_SOURCE_MODE,
            preserve.sensorSourceMode === 'manual_bench' ? 1 : 0
          );
        }
      }
      this.send({ type: 'reset' });
      if (preserve) {
        this.send({ type: 'set_hardware_config', hardwareConfig: preserve.hardwareConfig });
        this.send({ type: 'set_physics_mode', physicsMode: preserve.physicsMode });
        this.send({ type: 'set_sensor_source_mode', sensorSourceMode: preserve.sensorSourceMode });
      }
    };

    if (this.currentStatus === 'running' || this.currentStatus === 'paused') {
      this.stop(applyReset);
      return;
    }
    applyReset();
  }

  public setSpeed(speedPercent: number): void {
    this.writeSlot(SAB_SLOTS.SPEED_PERCENT, speedPercent);
    this.wakeWorker();
  }

  public setButton(which: 'a' | 'b' | 'logo', pressed: boolean): void {
    const val = pressed ? 1 : 0;
    if (which === 'a') {
      this.writeSlot(SAB_SLOTS.BUTTON_A, val);
      if (pressed) this.incrementSlot(SAB_SLOTS.BUTTON_A_PRESSES);
    } else if (which === 'b') {
      this.writeSlot(SAB_SLOTS.BUTTON_B, val);
      if (pressed) this.incrementSlot(SAB_SLOTS.BUTTON_B_PRESSES);
    } else {
      this.writeSlot(SAB_SLOTS.TOUCH_LOGO, val);
      if (pressed) this.incrementSlot(SAB_SLOTS.TOUCH_LOGO_PRESSES);
    }
  }

  public setSensor(slot: number, value: number): void {
    this.writeSlot(slot, Math.round(value));
    if (this.currentStatus === 'paused') {
      this.wakeWorker();
    } else if (this.currentStatus !== 'running') {
      this.send({ type: 'publish_snapshot' });
    }
  }

  public triggerGesture(bitMask: number): void {
    if (this.controlView) {
      Atomics.or(this.controlView, SAB_SLOTS.GESTURE_FLAGS, bitMask);
    } else {
      this.send({ type: 'set_input_fallback', slot: SAB_SLOTS.GESTURE_FLAGS, value: bitMask });
    }
  }

  public injectRadio(message: string): void {
    this.send({ type: 'inject_radio', message });
  }

  private writeSlot(slot: number, value: number): void {
    if (this.controlView) {
      Atomics.store(this.controlView, slot, value);
    } else {
      this.send({ type: 'set_input_fallback', slot, value });
    }
  }

  private incrementSlot(slot: number): void {
    if (this.controlView) {
      Atomics.add(this.controlView, slot, 1);
    }
  }

  public dispose(): void {
    if (this.stopWatchdog) clearTimeout(this.stopWatchdog);
    this.worker?.terminate();
    this.worker = null;
  }
}
