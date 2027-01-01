import { VirtualClock } from './clock/VirtualClock';
import { DEFAULT_HARDWARE_CONFIG, type HardwareConfig } from './hal/BoardProfiles';
import { MaqueenCoprocessor, VirtualExternalI2CDevice } from './hal/MaqueenCoprocessor';
import { MaqueenPeripherals } from './hal/MaqueenPeripherals';
import { MicrobitV2Device } from './hal/MicrobitV2Device';
import { VirtualGPIOBus } from './hal/VirtualGPIOBus';
import { VirtualI2CBus, type I2CSlaveDevice } from './hal/VirtualI2CBus';
import {
  getCalibrationProfile,
  type PhysicsMode,
} from './physics/CalibrationProfiles';
import { resolveRobotCollisions } from './physics/CollisionSolver';
import {
  DifferentialDrive,
  thetaRadToCompassDegrees,
} from './physics/DifferentialDrive';
import {
  castUltrasonicCone,
  sampleLineSensors,
  type LineSensorSample,
  type UltrasonicConeSample,
} from './physics/SensorSamplers';
import { MicroPythonRunner, type RunResult } from './runtime/MicroPythonRunner';
import {
  SAB_SLOTS,
  type ArenaSnapshot,
  type AudioCommand,
  type ConsoleEntry,
  type HardwareEvent,
  type ProjectFile,
  type RunStatus,
  type SensorSourceMode,
  type SimulationSnapshot,
  type TelemetryPoint,
} from './runtime/RuntimeProtocol';
import { ARENA_PRESETS } from './world/presets';
import {
  WORLD_MUTATION_OP,
  type WorldMutationBus,
  type WorldMutationRecord,
} from './world/WorldMutationBus';
import { WorldScene, type WorldSceneDefinition } from './world/WorldScene';

export interface SimulationEngineOptions {
  controlView?: Int32Array | null;
  worldMutationBus?: WorldMutationBus | null;
  hardwareConfig?: HardwareConfig;
  arenaScene?: WorldSceneDefinition;
  physicsMode?: PhysicsMode;
  sensorSourceMode?: SensorSourceMode;
  /** Set false in tests that specifically verify unmapped I2C 0x10 ENODEV behavior. */
  attachMaqueenCoprocessor?: boolean;
  headless?: boolean;
  maxHeadlessSimUs?: number;
  wasmUrl?: string;
  onSnapshot?: (snapshot: SimulationSnapshot) => void;
  onConsole?: (entries: ConsoleEntry[]) => void;
  onAudio?: (command: AudioCommand) => void;
  onStatus?: (status: RunStatus, errorMessage?: string) => void;
  onVirtualTick?: (simTimeMs: number) => void;
}

/**
 * Top-level, 100% DOM-free Simulation Engine coordinator.
 * Runs identically inside the browser Simulation Web Worker and headlessly in Node/Vitest.
 */
export class SimulationEngine {
  public readonly clock: VirtualClock;
  public readonly gpio: VirtualGPIOBus;
  public readonly i2c: VirtualI2CBus;
  public readonly microbit: MicrobitV2Device;
  public readonly coprocessor: MaqueenCoprocessor;
  public readonly externalI2C: VirtualExternalI2CDevice;
  public readonly maqueen: MaqueenPeripherals;

  public world: WorldScene;
  public readonly drive: DifferentialDrive;

  private readonly runner: MicroPythonRunner;
  private readonly options: SimulationEngineOptions;
  private readonly attachCoprocessor: boolean;
  private readonly controlView: Int32Array | null;
  private readonly worldMutationBus: WorldMutationBus | null;

  private physicsMode: PhysicsMode;
  private sensorSourceMode: SensorSourceMode;
  private tickCounter = 0;
  private lastResetPoseSeq = 0;
  private latestLineSample: LineSensorSample;
  private latestUltrasonicSample: UltrasonicConeSample;
  private lastCollisionLogged = false;

  private status: RunStatus = 'idle';
  private errorMessage: string | null = null;
  private activeFile: string | null = null;
  private activeLine: number | null = null;
  private executedFiles = new Set<string>();

  private readonly events: HardwareEvent[] = [];
  private readonly maxEvents = 200;
  private readonly telemetry: TelemetryPoint[] = [];
  private readonly maxTelemetryPoints = 160;
  private lastTelemetryMs = -100;
  private nextEventId = 1;
  private nextConsoleId = 1;
  public readonly consoleHistory: ConsoleEntry[] = [];

  constructor(options: SimulationEngineOptions = {}) {
    this.options = options;
    this.controlView = options.controlView ?? null;
    this.worldMutationBus = options.worldMutationBus ?? null;
    this.attachCoprocessor = options.attachMaqueenCoprocessor ?? true;
    const hwConfig: HardwareConfig = options.hardwareConfig ?? {
      ...DEFAULT_HARDWARE_CONFIG,
      expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
    };

    this.physicsMode = options.physicsMode ?? 'ideal';
    this.sensorSourceMode = options.sensorSourceMode ?? 'live_arena';
    this.world = new WorldScene(options.arenaScene ?? ARENA_PRESETS[0]);
    this.drive = new DifferentialDrive(
      this.world.startPose,
      getCalibrationProfile(this.physicsMode)
    );

    if (this.controlView) {
      Atomics.store(
        this.controlView,
        SAB_SLOTS.PHYSICS_MODE,
        this.physicsMode === 'realistic' ? 1 : 0
      );
      Atomics.store(
        this.controlView,
        SAB_SLOTS.SENSOR_SOURCE_MODE,
        this.sensorSourceMode === 'manual_bench' ? 1 : 0
      );
      this.lastResetPoseSeq = Atomics.load(this.controlView, SAB_SLOTS.RESET_POSE_SEQ);
    }

    this.gpio = new VirtualGPIOBus((cat, sev, msg) => this.pushEvent(cat, sev, msg));
    this.i2c = new VirtualI2CBus();
    this.microbit = new MicrobitV2Device(
      this.gpio,
      this.controlView,
      (cmd) => this.options.onAudio?.(cmd),
      (cat, sev, msg) => this.pushEvent(cat, sev, msg)
    );
    this.coprocessor = new MaqueenCoprocessor(hwConfig, (cat, sev, msg) =>
      this.pushEvent(cat, sev, msg)
    );
    this.externalI2C = new VirtualExternalI2CDevice();
    this.maqueen = new MaqueenPeripherals({
      gpio: this.gpio,
      coprocessor: this.coprocessor,
      externalI2C: this.externalI2C,
      config: hwConfig,
      controlView: this.controlView,
      emitAudio: (cmd) => this.options.onAudio?.(cmd),
      emitEvent: (cat, sev, msg) => this.pushEvent(cat, sev, msg),
      onExternalI2CChange: (enabled) => {
        if (enabled) this.i2c.registerDevice(this.externalI2C);
        else this.i2c.unregisterDevice(this.externalI2C.address);
      },
    });

    if (this.attachCoprocessor) {
      this.i2c.registerDevice(this.coprocessor);
    }
    this.syncExternalI2CDevice(hwConfig);

    // Sample initial arena sensors at start pose
    const geom = this.drive.getProfile().geometry;
    this.latestLineSample = sampleLineSensors(this.drive.getState(), geom, this.world);
    this.latestUltrasonicSample = castUltrasonicCone(this.drive.getState(), geom, this.world, 0, 0);

    // Wire Live Arena providers into Maqueen & micro:bit V2 IMU
    this.syncArenaSensorProviders();

    this.clock = new VirtualClock({
      dtUs: 2000,
      controlView: this.controlView,
      headless: options.headless ?? false,
      maxHeadlessSimUs: options.maxHeadlessSimUs,
      onTick: (dtUs, simTimeUs) => {
        this.stepPhysicsAndSensors(dtUs);
        this.microbit.tick(dtUs, simTimeUs);
        this.maqueen.tick(simTimeUs);
        this.options.onVirtualTick?.(Math.floor(simTimeUs / 1000));
      },
      onPausedPoll: (simTimeUs) => {
        this.syncLiveControlSlots();
        this.maqueen.tick(simTimeUs);
      },
      onPauseStateChange: (paused) => {
        this.status = paused ? 'paused' : 'running';
        this.options.onStatus?.(this.status);
        this.publishSnapshot();
      },
      onSnapshot: () => {
        this.publishSnapshot();
      },
    });

    this.runner = new MicroPythonRunner({
      clock: this.clock,
      gpio: this.gpio,
      i2c: this.i2c,
      microbit: this.microbit,
      wasmUrl: options.wasmUrl,
      callbacks: {
        onStdout: (text) => this.pushConsole('stdout', text),
        onStderr: (text) => this.pushConsole('stderr', text),
        onEvent: (cat, sev, msg) => this.pushEvent(cat, sev, msg),
        onSourceLocation: (file, line) => {
          this.activeFile = file;
          this.activeLine = line;
          if (file) {
            this.executedFiles.add(file.replace(/^\/+/, ''));
          }
        },
      },
    });
  }

  private syncArenaSensorProviders(): void {
    if (this.sensorSourceMode === 'live_arena') {
      this.maqueen.setEnvironmentProviders({
        getLineSensors: () => ({
          left: this.latestLineSample.left,
          right: this.latestLineSample.right,
        }),
        getUltrasonicDistanceCm: () => this.latestUltrasonicSample.distanceCm,
      });
      this.microbit.setArenaIMUProvider({
        getCompassHeading: () => thetaRadToCompassDegrees(this.drive.getState().thetaRad),
        getAccelOffsetMilliG: () => {
          const st = this.drive.getState();
          return {
            x: st.accelLatMilliG,
            y: st.accelFwdMilliG,
            shock: st.collisionShockMilliG,
          };
        },
      });
    } else {
      this.maqueen.setEnvironmentProviders({});
      this.microbit.setArenaIMUProvider(null);
    }
  }

  private syncLiveControlSlots(): void {
    if (!this.controlView) return;

    const nextPhys: PhysicsMode =
      Atomics.load(this.controlView, SAB_SLOTS.PHYSICS_MODE) === 1 ? 'realistic' : 'ideal';
    if (nextPhys !== this.physicsMode) {
      this.physicsMode = nextPhys;
      this.drive.setProfile(getCalibrationProfile(nextPhys));
      this.pushEvent(
        'system',
        'info',
        `Physics switched to ${nextPhys === 'realistic' ? 'Realistic Maqueen' : 'Ideal'} mode`
      );
    }

    const nextSrc: SensorSourceMode =
      Atomics.load(this.controlView, SAB_SLOTS.SENSOR_SOURCE_MODE) === 1
        ? 'manual_bench'
        : 'live_arena';
    if (nextSrc !== this.sensorSourceMode) {
      this.sensorSourceMode = nextSrc;
      this.syncArenaSensorProviders();
      this.pushEvent(
        'sensor',
        'info',
        `Sensors switched to ${nextSrc === 'live_arena' ? 'Live Arena' : 'Manual Bench'}`
      );
    }

    const resetSeq = Atomics.load(this.controlView, SAB_SLOTS.RESET_POSE_SEQ);
    if (resetSeq > this.lastResetPoseSeq) {
      this.lastResetPoseSeq = resetSeq;
      this.resetPoseInternal();
      this.pushEvent('system', 'info', 'Robot returned to Start Pose');
    }

    // Drain any live Arena Builder mutations (dragging obstacles, painting floor tape, etc.)
    if (this.worldMutationBus) {
      const drained = this.worldMutationBus.drain((rec) => this.applyWorldMutationInternal(rec));
      if (drained > 0) {
        this.resampleArenaSensors();
      }
    }
  }

  public applyWorldMutation(rec: WorldMutationRecord): void {
    this.applyWorldMutationInternal(rec);
    this.resampleArenaSensors();
    this.publishSnapshot();
  }

  private applyWorldMutationInternal(rec: WorldMutationRecord): void {
    switch (rec.op) {
      case WORLD_MUTATION_OP.DRAW_CAPSULE: {
        const color: 0 | 255 = rec.f < 128 ? 0 : 255;
        this.world.appendFreehandSegment(rec.a, rec.b, rec.c, rec.d, Math.max(4, rec.e * 2), color);
        break;
      }
      case WORLD_MUTATION_OP.UPDATE_OBSTACLE: {
        this.world.updateObstacleAt(Math.round(rec.a), rec.b, rec.c, rec.d, rec.e);
        break;
      }
      case WORLD_MUTATION_OP.ADD_OBSTACLE: {
        const isCircle = Math.round(rec.a) === 1;
        const idNum = Math.round(rec.f);
        if (isCircle) {
          this.world.addObstacle({
            id: `obs-custom-${idNum}`,
            kind: 'circle',
            x: rec.b,
            y: rec.c,
            radius: Math.max(15, rec.d),
            color: '#475569',
            label: `P${idNum}`,
          });
        } else {
          this.world.addObstacle({
            id: `obs-custom-${idNum}`,
            kind: 'rect',
            x: rec.b,
            y: rec.c,
            width: Math.max(20, rec.d),
            height: Math.max(20, rec.e),
            color: '#334155',
            label: `B${idNum}`,
          });
        }
        break;
      }
      case WORLD_MUTATION_OP.DELETE_OBSTACLE: {
        this.world.deleteObstacleAt(Math.round(rec.a));
        break;
      }
      case WORLD_MUTATION_OP.SET_START_POSE: {
        this.world.setStartPose(rec.a, rec.b, rec.c);
        // When not actively running or paused, place robot directly on the moved start pose for immediate feedback
        if (this.status !== 'running' && this.status !== 'paused') {
          this.drive.reset(this.world.startPose);
        }
        break;
      }
      case WORLD_MUTATION_OP.CLEAR_FLOOR: {
        this.world.clearFloor();
        break;
      }
    }
  }

  private resampleArenaSensors(): void {
    const profile = this.drive.getProfile();
    const pose = this.drive.getState();
    this.latestLineSample = sampleLineSensors(pose, profile.geometry, this.world);
    this.latestUltrasonicSample = castUltrasonicCone(
      pose,
      profile.geometry,
      this.world,
      profile.ultrasonicNoiseCm,
      this.tickCounter
    );
  }

  private resetPoseInternal(): void {
    this.drive.reset(this.world.startPose);
    this.lastCollisionLogged = false;
    const profile = this.drive.getProfile();
    this.latestLineSample = sampleLineSensors(this.drive.getState(), profile.geometry, this.world);
    this.latestUltrasonicSample = castUltrasonicCone(
      this.drive.getState(),
      profile.geometry,
      this.world,
      profile.ultrasonicNoiseCm,
      this.tickCounter
    );
  }

  private stepPhysicsAndSensors(dtUs: number): void {
    this.tickCounter++;
    this.syncLiveControlSlots();

    const leftPwm = this.coprocessor.getLeftMotor().signedSpeed;
    const rightPwm = this.coprocessor.getRightMotor().signedSpeed;
    const dtSec = dtUs / 1_000_000;
    const profile = this.drive.getProfile();

    const proposal = this.drive.proposeStep(leftPwm, rightPwm, dtSec);
    const col = resolveRobotCollisions(
      proposal.nextX,
      proposal.nextY,
      profile.geometry.collisionRadiusMm,
      proposal.vxMmPerSec,
      proposal.vyMmPerSec,
      this.world
    );
    this.drive.commitStep(
      proposal,
      col.x,
      col.y,
      col.collided,
      col.hitObstacleId,
      col.impactSpeedMmPerSec,
      dtSec
    );

    if (col.collided && !this.lastCollisionLogged) {
      this.lastCollisionLogged = true;
      this.pushEvent(
        'sensor',
        'warn',
        `Collision with ${col.hitObstacleId ?? 'obstacle'} (impact ${Math.round(col.impactSpeedMmPerSec)} mm/s)`
      );
    } else if (!col.collided) {
      this.lastCollisionLogged = false;
    }

    const pose = this.drive.getState();
    this.latestLineSample = sampleLineSensors(pose, profile.geometry, this.world);
    this.latestUltrasonicSample = castUltrasonicCone(
      pose,
      profile.geometry,
      this.world,
      profile.ultrasonicNoiseCm,
      this.tickCounter
    );

    // Record telemetry sample every 50 ms virtual time for real-time Motor & Sensor strip charts
    const simMs = this.clock.getTimeMs();
    if (simMs - this.lastTelemetryMs >= 50) {
      this.recordTelemetrySample(simMs, leftPwm, rightPwm);
    }
  }

  private recordTelemetrySample(simMs: number, leftPwm: number, rightPwm: number): void {
    this.lastTelemetryMs = simMs;
    const pose = this.drive.getState();
    this.telemetry.push({
      simTimeMs: simMs,
      leftPwm,
      rightPwm,
      leftSpeedCmS: Math.round((pose.vLeftMmPerSec / 10) * 10) / 10,
      rightSpeedCmS: Math.round((pose.vRightMmPerSec / 10) * 10) / 10,
      ultrasonicCm: this.maqueen.getUltrasonicDistanceCm(),
      lineLeft: this.maqueen.getLineLeft(),
      lineRight: this.maqueen.getLineRight(),
    });
    if (this.telemetry.length > this.maxTelemetryPoints) {
      this.telemetry.shift();
    }
  }

  public setArenaScene(def: WorldSceneDefinition, resetRobot = true): void {
    this.world = new WorldScene(def);
    if (resetRobot) {
      this.resetPose();
    } else {
      this.resampleArenaSensors();
      this.publishSnapshot();
    }
  }

  public resetPose(): void {
    this.tickCounter = 0;
    this.resetPoseInternal();
    this.publishSnapshot();
  }

  public setPhysicsMode(mode: PhysicsMode, syncToSab = true): void {
    this.physicsMode = mode;
    this.drive.setProfile(getCalibrationProfile(mode));
    if (syncToSab && this.controlView) {
      Atomics.store(this.controlView, SAB_SLOTS.PHYSICS_MODE, mode === 'realistic' ? 1 : 0);
    }
    this.publishSnapshot();
  }

  public setSensorSourceMode(mode: SensorSourceMode, syncToSab = true): void {
    this.sensorSourceMode = mode;
    if (syncToSab && this.controlView) {
      Atomics.store(
        this.controlView,
        SAB_SLOTS.SENSOR_SOURCE_MODE,
        mode === 'manual_bench' ? 1 : 0
      );
    }
    this.syncArenaSensorProviders();
    this.publishSnapshot();
  }

  public setHardwareConfig(config: HardwareConfig): void {
    this.maqueen.setConfig(config);
    this.syncExternalI2CDevice(config);
    this.publishSnapshot();
  }

  private syncExternalI2CDevice(config: HardwareConfig): void {
    if (config.expansion.externalI2CDevice) {
      this.i2c.registerDevice(this.externalI2C);
    } else {
      this.i2c.unregisterDevice(this.externalI2C.address);
    }
  }

  public registerI2CDevice(device: I2CSlaveDevice): void {
    this.i2c.registerDevice(device);
  }

  public reset(): void {
    this.clock.reset();
    this.gpio.reset();
    this.i2c.reset();
    this.microbit.reset();
    this.maqueen.reset();
    this.drive.reset(this.world.startPose);
    this.tickCounter = 0;
    if (this.controlView) {
      this.lastResetPoseSeq = Atomics.load(this.controlView, SAB_SLOTS.RESET_POSE_SEQ);
    }
    this.lastCollisionLogged = false;
    const profile = this.drive.getProfile();
    this.latestLineSample = sampleLineSensors(this.drive.getState(), profile.geometry, this.world);
    this.latestUltrasonicSample = castUltrasonicCone(
      this.drive.getState(),
      profile.geometry,
      this.world,
      profile.ultrasonicNoiseCm,
      0
    );
    this.events.length = 0;
    this.telemetry.length = 0;
    this.lastTelemetryMs = -100;
    this.consoleHistory.length = 0;
    this.nextEventId = 1;
    this.nextConsoleId = 1;
    this.activeFile = null;
    this.activeLine = null;
    this.executedFiles.clear();
    this.errorMessage = null;
    this.status = 'idle';
    this.options.onStatus?.('idle');
    this.publishSnapshot();
  }

  public async run(files: ProjectFile[], entryFile = 'main.py'): Promise<RunResult> {
    this.reset();
    this.status = 'running';
    this.options.onStatus?.('running');
    this.recordTelemetrySample(0, 0, 0);
    this.pushEvent('system', 'info', `Started ${entryFile} (${files.length} file${files.length === 1 ? '' : 's'} mounted)`);
    this.publishSnapshot();

    const result = await this.runner.runProject(files, entryFile);

    // Always ensure audio & motors stop safely once VM finishes unwinding
    this.microbit.stopMusic(this.clock.getTimeUs());
    this.maqueen.stopBuzzer(this.clock.getTimeMs());
    if (result.stoppedByUser || result.errorMessage) {
      this.coprocessor.emergencyStopMotors();
    }
    this.recordTelemetrySample(
      this.clock.getTimeMs(),
      this.coprocessor.getLeftMotor().signedSpeed,
      this.coprocessor.getRightMotor().signedSpeed
    );

    if (result.errorMessage) {
      this.status = 'error';
      this.errorMessage = result.errorMessage;
      this.pushEvent('system', 'error', 'Program terminated with Python exception');
      this.options.onStatus?.('error', result.errorMessage);
    } else if (result.stoppedByUser) {
      this.status = 'stopped';
      this.pushEvent('system', 'info', 'Program stopped');
      this.options.onStatus?.('stopped');
    } else {
      this.status = 'idle';
      this.pushEvent('system', 'info', 'Program finished');
      this.options.onStatus?.('idle');
    }

    this.publishSnapshot();
    return result;
  }

  private getArenaSnapshot(): ArenaSnapshot {
    const st = this.drive.getState();
    return {
      sceneId: this.world.id,
      sceneName: this.world.name,
      widthMm: this.world.widthMm,
      heightMm: this.world.heightMm,
      mmPerPixel: this.world.mmPerPixel,
      floorRevision: this.world.floorRevision,
      physicsMode: this.physicsMode,
      sensorSourceMode: this.sensorSourceMode,
      robot: {
        x: Math.round(st.x * 10) / 10,
        y: Math.round(st.y * 10) / 10,
        thetaRad: st.thetaRad,
        compassHeading: thetaRadToCompassDegrees(st.thetaRad),
        vLeftMmPerSec: Math.round(st.vLeftMmPerSec * 10) / 10,
        vRightMmPerSec: Math.round(st.vRightMmPerSec * 10) / 10,
        linearSpeedMmPerSec: Math.round(st.linearSpeedMmPerSec * 10) / 10,
        angularSpeedRadPerSec: Math.round(st.angularSpeedRadPerSec * 1000) / 1000,
        wheelLeftRad: st.wheelLeftRad,
        wheelRightRad: st.wheelRightRad,
        collided: st.collided,
        hitObstacleId: st.hitObstacleId,
        collisionCount: st.collisionCount,
        distanceTraveledMm: Math.round(st.distanceTraveledMm),
        trail: st.trail.map((p) => ({ x: p.x, y: p.y })),
      },
      lineSensors: {
        left: this.latestLineSample.left,
        right: this.latestLineSample.right,
        leftPos: { ...this.latestLineSample.leftPos },
        rightPos: { ...this.latestLineSample.rightPos },
        leftReflectance: this.latestLineSample.leftReflectance,
        rightReflectance: this.latestLineSample.rightReflectance,
      },
      ultrasonicCone: {
        origin: { ...this.latestUltrasonicSample.origin },
        distanceCm: this.latestUltrasonicSample.distanceCm,
        hitPoint: this.latestUltrasonicSample.hitPoint
          ? { ...this.latestUltrasonicSample.hitPoint }
          : null,
        rays: this.latestUltrasonicSample.rays.map((r) => ({ ...r })),
      },
      obstacles: this.world.obstacles.map((o) => ({ ...o })),
      floorStrokes: this.world.floorStrokes.map((s) => ({
        ...s,
        points: s.points ? s.points.map((p) => ({ ...p })) : undefined,
      })),
      startPose: { ...this.world.startPose },
    };
  }

  public getSnapshot(): SimulationSnapshot {
    return {
      status: this.status,
      simTimeMs: this.clock.getTimeMs(),
      speedPercent: this.clock.getSpeedPercent(),
      activeFile: this.activeFile,
      activeLine: this.activeLine,
      executedFiles: Array.from(this.executedFiles),
      microbit: this.microbit.getSnapshot(),
      maqueen: this.maqueen.getSnapshot(),
      arena: this.getArenaSnapshot(),
      telemetry: this.telemetry.slice(),
      recentI2C: this.i2c.getRecentTransactions(40),
      recentEvents: this.events.slice(-40),
      errorMessage: this.errorMessage,
    };
  }

  public publishSnapshot(): void {
    this.options.onSnapshot?.(this.getSnapshot());
  }

  private pushConsole(stream: ConsoleEntry['stream'], text: string): void {
    const entry: ConsoleEntry = {
      id: this.nextConsoleId++,
      stream,
      text,
      simTimeMs: this.clock.getTimeMs(),
    };
    this.consoleHistory.push(entry);
    this.options.onConsole?.([entry]);
  }

  private pushEvent(
    category: HardwareEvent['category'],
    severity: HardwareEvent['severity'],
    message: string
  ): void {
    const loc = this.runner?.getSourceLocation();
    this.events.push({
      id: this.nextEventId++,
      simTimeMs: this.clock.getTimeMs(),
      category,
      severity,
      message,
      sourceFile: loc?.file,
      sourceLine: loc?.line,
    });
    if (this.events.length > this.maxEvents) {
      this.events.splice(0, this.events.length - this.maxEvents);
    }
  }
}
