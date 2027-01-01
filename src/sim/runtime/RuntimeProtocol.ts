/**
 * SharedArrayBuffer control layout and Worker <-> Main Thread message contracts.
 * Kept 100% browser-DOM-free so src/sim runs identically in Web Workers and Node/Vitest.
 */

export const SAB_SLOTS = {
  RUN_STATE: 0,         // 0=IDLE, 1=RUNNING, 2=PAUSED, 3=STOP_REQUESTED, 4=STEP_ONCE
  SPEED_PERCENT: 1,     // 25, 50, 100, 200, 400 (0 = unbounded headless test mode)
  WAKE_SIGNAL: 2,       // Futex target for Atomics.wait / Atomics.notify

  // Interactive micro:bit V2 inputs
  BUTTON_A: 3,          // 0 or 1 (currently pressed)
  BUTTON_A_PRESSES: 4,  // Monotonic press counter
  BUTTON_B: 5,
  BUTTON_B_PRESSES: 6,
  TOUCH_LOGO: 7,
  TOUCH_LOGO_PRESSES: 8,

  // micro:bit V2 environment sensors
  ACCEL_X: 9,           // millig (-2000..2000)
  ACCEL_Y: 10,          // millig (-2000..2000)
  ACCEL_Z: 11,          // millig (-2000..2000, default -1024 = face up)
  COMPASS_HEADING: 12,  // 0..359 degrees
  TEMPERATURE: 13,      // Celsius (-10..60, default 21)
  LIGHT_LEVEL: 14,      // 0..255 (default 128)
  SOUND_LEVEL: 15,      // 0..255 (default 0)

  // Manual edge pin touches / analog overrides (-1 = no manual override)
  PIN0_TOUCH: 16,
  PIN1_TOUCH: 17,
  PIN2_TOUCH: 18,
  PIN0_ANALOG_IN: 19,
  PIN1_ANALOG_IN: 20,
  PIN2_ANALOG_IN: 21,

  // Gesture injection (bitmask cleared on read)
  GESTURE_FLAGS: 22,    // bit 0: shake, bit 1: freefall, bit 2: 3g, bit 3: 6g

  // Maqueen Lite 4.2 interactive sensor overrides (Phase 2; Arena overrides in Phase 3)
  MAQUEEN_LINE_LEFT: 23,        // 0 = black line, 1 = white surface (default 1)
  MAQUEEN_LINE_RIGHT: 24,       // 0 = black line, 1 = white surface (default 1)
  MAQUEEN_ULTRASONIC_MM: 25,    // distance in mm (20..4000), -1 = no echo / timeout
  MAQUEEN_IR_SEQ: 26,           // monotonic IR press counter
  MAQUEEN_IR_CODE: 27,          // last NEC 8-bit command code (0..255)

  // Gravity Expansion P0/P1/P2 interactive input values
  EXP_P0_INPUT: 28,             // 0/1 (digital_in) or 0..1023 (analog_in)
  EXP_P1_INPUT: 29,
  EXP_P2_INPUT: 30,

  // Live packed HardwareConfig bitmask (enables instant mid-run toggling of Buzzer Switch, SR04, Servos, Gravity!)
  MAQUEEN_HW_FLAGS: 31,

  // Phase 3 Physics & Arena live toggles
  PHYSICS_MODE: 32,             // 0 = ideal, 1 = realistic
  SENSOR_SOURCE_MODE: 33,       // 0 = live_arena, 1 = manual_bench
  RESET_POSE_SEQ: 34,           // monotonic counter for live mid-run/paused Start Pose reset

  TOTAL_SLOTS: 36,
} as const;

export const RUN_STATE = {
  IDLE: 0,
  RUNNING: 1,
  PAUSED: 2,
  STOP_REQUESTED: 3,
  STEP_ONCE: 4,
} as const;

export type RunStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'error';

export interface ProjectFile {
  name: string;
  content: string;
  readOnly?: boolean;
}

export type PinMode = 'unused' | 'digital_in' | 'digital_out' | 'analog_in' | 'pwm_out' | 'i2c' | 'neopixel' | 'touch' | 'display';

export interface PinSnapshot {
  id: number;
  mode: PinMode;
  digitalValue: 0 | 1;
  analogValue: number;      // 0..1023
  pwmPeriodUs: number;      // default 20000 (50 Hz)
  touched: boolean;
}

export interface I2CTransaction {
  id: number;
  simTimeMs: number;
  op: 'init' | 'scan' | 'write' | 'read';
  addr: number;
  bytes: number[];
  ok: boolean;
  errorCode?: number;
  note?: string;
  sourceFile?: string;
  sourceLine?: number;
}

export interface HardwareEvent {
  id: number;
  simTimeMs: number;
  category: 'system' | 'gpio' | 'i2c' | 'display' | 'audio' | 'sensor' | 'conflict' | 'radio';
  severity: 'info' | 'warn' | 'error';
  message: string;
  sourceFile?: string;
  sourceLine?: number;
}

export interface AudioCommand {
  source: 'microbit_speaker' | 'maqueen_buzzer';
  action: 'tone' | 'stop';
  frequencyHz: number;
  durationMs: number;      // 0 = continuous until stop (wall-clock adjusted)
  volume: number;          // 0..1
  simTimeMs: number;
}

export interface ConsoleEntry {
  id: number;
  stream: 'stdout' | 'stderr' | 'system';
  text: string;
  simTimeMs: number;
}

export interface MicrobitV2Snapshot {
  /** 5x5 matrix brightness 0..9, row-major length 25 */
  displayPixels: number[];
  displayOn: boolean;
  buttonA: boolean;
  buttonB: boolean;
  touchLogo: boolean;
  speakerOn: boolean;
  speakerActiveFreqHz: number;
  volume: number;           // 0..255
  accelerometer: { x: number; y: number; z: number; gesture: string };
  compassHeading: number;
  temperature: number;
  lightLevel: number;
  soundLevel: number;
  radioOn: boolean;
  radioGroup: number;
  pins: PinSnapshot[];
  neopixels: Record<number, Array<[number, number, number]>>;
}

import {
  DEFAULT_HARDWARE_CONFIG,
  type GravityDeviceType,
  type HardwareConfig,
  type PinConflict,
} from '../hal/BoardProfiles';
import type { PhysicsMode } from '../physics/CalibrationProfiles';
import type { LineSensorSample, UltrasonicConeSample } from '../physics/SensorSamplers';
import type {
  FloorStroke,
  RobotStartPose,
  WorldObstacle,
  WorldSceneDefinition,
} from '../world/WorldScene';
import type { WorldMutationRecord } from '../world/WorldMutationBus';

export type SensorSourceMode = 'live_arena' | 'manual_bench';

const GRAVITY_DEVICE_ORDER: GravityDeviceType[] = [
  'none',
  'digital_in',
  'digital_out',
  'analog_in',
  'pwm_out',
];

export function packHardwareConfigFlags(config: HardwareConfig): number {
  let bits = 0;
  if (config.buzzerSwitchOn) bits |= 1 << 0;
  if (config.ultrasonicAttached) bits |= 1 << 1;
  if (config.servo1Attached) bits |= 1 << 2;
  if (config.servo2Attached) bits |= 1 << 3;
  if (config.expansion.externalI2CDevice) bits |= 1 << 4;
  bits |= (Math.max(0, GRAVITY_DEVICE_ORDER.indexOf(config.expansion.p0)) & 0x7) << 8;
  bits |= (Math.max(0, GRAVITY_DEVICE_ORDER.indexOf(config.expansion.p1)) & 0x7) << 11;
  bits |= (Math.max(0, GRAVITY_DEVICE_ORDER.indexOf(config.expansion.p2)) & 0x7) << 14;
  return bits;
}

export function unpackHardwareConfigFlags(
  bits: number,
  profileId: HardwareConfig['profileId'] = 'maqueen-lite-v4.2'
): HardwareConfig {
  const decodeExp = (shift: number): GravityDeviceType =>
    GRAVITY_DEVICE_ORDER[(bits >> shift) & 0x7] ?? 'none';
  return {
    profileId,
    buzzerSwitchOn: (bits & (1 << 0)) !== 0,
    ultrasonicAttached: (bits & (1 << 1)) !== 0,
    servo1Attached: (bits & (1 << 2)) !== 0,
    servo2Attached: (bits & (1 << 3)) !== 0,
    expansion: {
      p0: decodeExp(8),
      p1: decodeExp(11),
      p2: decodeExp(14),
      externalI2CDevice: (bits & (1 << 4)) !== 0,
    },
  };
}

export interface MotorChannelSnapshot {
  direction: 'forward' | 'backward' | 'stopped';
  pwm: number;          // 0..255
  signedSpeed: number;  // -255..255
}

export interface MaqueenSnapshot {
  config: HardwareConfig;
  conflicts: PinConflict[];
  leftMotor: MotorChannelSnapshot;
  rightMotor: MotorChannelSnapshot;
  headlightLeft: number;      // 0..1 (digital 0/1 or PWM brightness)
  headlightRight: number;     // 0..1
  rgbLeds: Array<[number, number, number]>; // 4x [R, G, B] on P15
  buzzerActive: boolean;
  buzzerFreqHz: number;
  lineLeft: 0 | 1;            // 0 = black line, 1 = white floor
  lineRight: 0 | 1;
  ultrasonicDistanceCm: number | null; // null = no echo / detached
  ultrasonicLastReadCm: number | null;
  servo1Angle: number;        // 0..180
  servo2Angle: number;        // 0..180
  lastIrCode: number | null;
  lastIrTimeMs: number | null;
  expansionStates: {
    p0: { type: string; value: number };
    p1: { type: string; value: number };
    p2: { type: string; value: number };
    externalI2CValue: number | null;
  };
}

export interface ArenaRobotSnapshot {
  x: number;
  y: number;
  thetaRad: number;
  compassHeading: number;
  vLeftMmPerSec: number;
  vRightMmPerSec: number;
  linearSpeedMmPerSec: number;
  angularSpeedRadPerSec: number;
  wheelLeftRad: number;
  wheelRightRad: number;
  collided: boolean;
  hitObstacleId: string | null;
  collisionCount: number;
  distanceTraveledMm: number;
  trail: Array<{ x: number; y: number }>;
}

export interface ArenaSnapshot {
  sceneId: string;
  sceneName: string;
  widthMm: number;
  heightMm: number;
  mmPerPixel: number;
  floorRevision: number;
  physicsMode: PhysicsMode;
  sensorSourceMode: SensorSourceMode;
  robot: ArenaRobotSnapshot;
  lineSensors: LineSensorSample;
  ultrasonicCone: UltrasonicConeSample;
  obstacles: WorldObstacle[];
  floorStrokes: FloorStroke[];
  startPose: RobotStartPose;
}

export interface TelemetryPoint {
  simTimeMs: number;
  leftPwm: number;
  rightPwm: number;
  leftSpeedCmS: number;
  rightSpeedCmS: number;
  ultrasonicCm: number | null;
  lineLeft: 0 | 1;
  lineRight: 0 | 1;
}

export interface SimulationSnapshot {
  status: RunStatus;
  simTimeMs: number;
  speedPercent: number;
  activeFile: string | null;
  activeLine: number | null;
  executedFiles?: string[];
  microbit: MicrobitV2Snapshot;
  maqueen: MaqueenSnapshot;
  arena: ArenaSnapshot;
  telemetry: TelemetryPoint[];
  recentI2C: I2CTransaction[];
  recentEvents: HardwareEvent[];
  errorMessage: string | null;
}

export type WorkerCommand =
  | {
      type: 'init';
      sab: SharedArrayBuffer | null;
      worldMutationSab?: SharedArrayBuffer | null;
      wasmUrl?: string;
      hardwareConfig?: HardwareConfig;
      arenaScene?: WorldSceneDefinition;
      physicsMode?: PhysicsMode;
      sensorSourceMode?: SensorSourceMode;
    }
  | {
      type: 'run';
      runId: number;
      files: ProjectFile[];
      entryFile: string;
      speedPercent: number;
      hardwareConfig: HardwareConfig;
      arenaScene?: WorldSceneDefinition;
      physicsMode?: PhysicsMode;
      sensorSourceMode?: SensorSourceMode;
      startPaused?: boolean;
    }
  | { type: 'set_hardware_config'; hardwareConfig: HardwareConfig }
  | { type: 'set_arena'; arenaScene: WorldSceneDefinition; resetRobot?: boolean }
  | { type: 'mutate_world'; mutation: WorldMutationRecord }
  | { type: 'set_physics_mode'; physicsMode: PhysicsMode }
  | { type: 'set_sensor_source_mode'; sensorSourceMode: SensorSourceMode }
  | { type: 'reset_pose' }
  | { type: 'publish_snapshot' }
  | { type: 'reset' }
  | { type: 'inject_radio'; message: string }
  | { type: 'trigger_ir'; code: number }
  | { type: 'set_input_fallback'; slot: number; value: number };

export type WorkerEvent =
  | { type: 'ready'; sabEnabled: boolean }
  | { type: 'snapshot'; runId: number; snapshot: SimulationSnapshot }
  | { type: 'console'; runId: number; entries: ConsoleEntry[] }
  | { type: 'audio'; runId: number; command: AudioCommand }
  | { type: 'status'; runId: number; status: RunStatus; errorMessage?: string };

export function createControlBuffer(): SharedArrayBuffer | null {
  if (typeof SharedArrayBuffer === 'undefined') {
    return null;
  }
  const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * Int32Array.BYTES_PER_ELEMENT);
  const view = new Int32Array(sab);
  initDefaultControlState(view);
  return sab;
}

export function initDefaultControlState(view: Int32Array): void {
  view[SAB_SLOTS.RUN_STATE] = RUN_STATE.IDLE;
  view[SAB_SLOTS.SPEED_PERCENT] = 100;
  view[SAB_SLOTS.WAKE_SIGNAL] = 0;
  view[SAB_SLOTS.BUTTON_A] = 0;
  view[SAB_SLOTS.BUTTON_A_PRESSES] = 0;
  view[SAB_SLOTS.BUTTON_B] = 0;
  view[SAB_SLOTS.BUTTON_B_PRESSES] = 0;
  view[SAB_SLOTS.TOUCH_LOGO] = 0;
  view[SAB_SLOTS.TOUCH_LOGO_PRESSES] = 0;
  view[SAB_SLOTS.ACCEL_X] = 0;
  view[SAB_SLOTS.ACCEL_Y] = 0;
  view[SAB_SLOTS.ACCEL_Z] = -1024;
  view[SAB_SLOTS.COMPASS_HEADING] = -1; // -1 = follow physical Arena robot heading when available
  view[SAB_SLOTS.TEMPERATURE] = 21;
  view[SAB_SLOTS.LIGHT_LEVEL] = 128;
  view[SAB_SLOTS.SOUND_LEVEL] = 0;
  view[SAB_SLOTS.PIN0_TOUCH] = 0;
  view[SAB_SLOTS.PIN1_TOUCH] = 0;
  view[SAB_SLOTS.PIN2_TOUCH] = 0;
  view[SAB_SLOTS.PIN0_ANALOG_IN] = -1;
  view[SAB_SLOTS.PIN1_ANALOG_IN] = -1;
  view[SAB_SLOTS.PIN2_ANALOG_IN] = -1;
  view[SAB_SLOTS.GESTURE_FLAGS] = 0;
  view[SAB_SLOTS.MAQUEEN_LINE_LEFT] = 1;      // White floor by default
  view[SAB_SLOTS.MAQUEEN_LINE_RIGHT] = 1;     // White floor by default
  view[SAB_SLOTS.MAQUEEN_ULTRASONIC_MM] = 350; // 35.0 cm default test target
  view[SAB_SLOTS.MAQUEEN_IR_SEQ] = 0;
  view[SAB_SLOTS.MAQUEEN_IR_CODE] = -1;
  view[SAB_SLOTS.EXP_P0_INPUT] = 0;
  view[SAB_SLOTS.EXP_P1_INPUT] = 0;
  view[SAB_SLOTS.EXP_P2_INPUT] = 0;
  view[SAB_SLOTS.MAQUEEN_HW_FLAGS] = packHardwareConfigFlags(DEFAULT_HARDWARE_CONFIG);
  view[SAB_SLOTS.PHYSICS_MODE] = 0;       // 0 = Ideal Mode
  view[SAB_SLOTS.SENSOR_SOURCE_MODE] = 0; // 0 = Live Arena
  view[SAB_SLOTS.RESET_POSE_SEQ] = 0;
}
