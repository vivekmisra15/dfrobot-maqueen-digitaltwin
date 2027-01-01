import type {
  AudioCommand,
  ConsoleEntry,
  ProjectFile,
  SimulationSnapshot,
} from '../runtime/RuntimeProtocol';

export interface MissionGoalSpec {
  id: string;
  label: string;
  check: (acc: MissionRunAccumulator, latest: SimulationSnapshot) => boolean;
}

export interface MissionGoalStatus {
  id: string;
  label: string;
  passed: boolean;
}

export interface MissionVerificationResult {
  missionId: string;
  goals: MissionGoalStatus[];
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  hadError: boolean;
}

export interface MissionRunAccumulator {
  hadError: boolean;
  completedNormally: boolean;
  stoppedAfterRunning: boolean;
  maxSimTimeMs: number;
  snapshotCount: number;

  // Console & multi-file
  stdoutCount: number;
  stdoutSample: string;
  seenSourceFiles: Set<string>;
  extraFileCount: number;

  // micro:bit V2
  ledDisplayEverOn: boolean;
  distinctLedFrames: Set<string>;
  buttonOrLogoEverPressed: boolean;
  v2SpeakerEverPlayed: boolean;

  // Maqueen outputs
  headlightLeftEverOn: boolean;
  headlightRightEverOn: boolean;
  headlightBothOffAfterOn: boolean;
  rgbIndicesEverLit: Set<number>;
  distinctRgbStates: Set<string>;
  rgbClearedAfterLit: boolean;
  buzzerDistinctFreqs: Set<number>;
  buzzerStoppedAfterOn: boolean;

  // Motors & I2C
  motorsEverForward: boolean;
  motorsEverBackward: boolean;
  motorsStoppedAfterMove: boolean;
  i2cMotorLeftWritten: boolean;
  i2cMotorRightWritten: boolean;
  differentialSpeedSeen: boolean;

  // Servos
  servo1Moved: boolean;
  servo1MinAngle: number;
  servo1MaxAngle: number;
  servo1ReturnedCenter: boolean;

  // Physics & trajectory
  maxDistanceMm: number;
  cumulativeTurnDeg: number;
  maxCollisions: number;
  hadWallOrObstacleCollision: boolean;

  // Sensors
  lineAnyBlackSeen: boolean;
  lineBothBlackSeen: boolean;
  lineBothWhiteAfterBlack: boolean;
  ultrasonicReadSeen: boolean;
  minUltrasonicReadCm: number;
  ultrasonicBelow26Seen: boolean;
  irCodeEverDecoded: boolean;
  motorMovedAfterIr: boolean;
  reachedMazeGoalRing: boolean;

  // Internal dedup / tracking
  _lastThetaRad: number | null;
  _seenEventIds: Set<number>;
  _seenI2CIds: Set<number>;
  _seenConsoleIds: Set<number>;
  _lastServo1NonCenter: boolean;
}

export function createMissionRunAccumulator(files: ProjectFile[] = []): MissionRunAccumulator {
  return {
    hadError: false,
    completedNormally: false,
    stoppedAfterRunning: false,
    maxSimTimeMs: 0,
    snapshotCount: 0,

    stdoutCount: 0,
    stdoutSample: '',
    seenSourceFiles: new Set<string>(),
    extraFileCount: Math.max(0, files.length - 1),

    ledDisplayEverOn: false,
    distinctLedFrames: new Set<string>(),
    buttonOrLogoEverPressed: false,
    v2SpeakerEverPlayed: false,

    headlightLeftEverOn: false,
    headlightRightEverOn: false,
    headlightBothOffAfterOn: false,
    rgbIndicesEverLit: new Set<number>(),
    distinctRgbStates: new Set<string>(),
    rgbClearedAfterLit: false,
    buzzerDistinctFreqs: new Set<number>(),
    buzzerStoppedAfterOn: false,

    motorsEverForward: false,
    motorsEverBackward: false,
    motorsStoppedAfterMove: false,
    i2cMotorLeftWritten: false,
    i2cMotorRightWritten: false,
    differentialSpeedSeen: false,

    servo1Moved: false,
    servo1MinAngle: 90,
    servo1MaxAngle: 90,
    servo1ReturnedCenter: false,

    maxDistanceMm: 0,
    cumulativeTurnDeg: 0,
    maxCollisions: 0,
    hadWallOrObstacleCollision: false,

    lineAnyBlackSeen: false,
    lineBothBlackSeen: false,
    lineBothWhiteAfterBlack: false,
    ultrasonicReadSeen: false,
    minUltrasonicReadCm: Infinity,
    ultrasonicBelow26Seen: false,
    irCodeEverDecoded: false,
    motorMovedAfterIr: false,
    reachedMazeGoalRing: false,

    _lastThetaRad: null,
    _seenEventIds: new Set<number>(),
    _seenI2CIds: new Set<number>(),
    _seenConsoleIds: new Set<number>(),
    _lastServo1NonCenter: false,
  };
}

function normalizeAngleDelta(deltaRad: number): number {
  let d = deltaRad;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Incrementally folds a SimulationSnapshot (and optional Console entries) into the
 * run accumulator. Reads BOTH instantaneous state AND event/I2C/telemetry histories so
 * rapid pulses between UI frames are never missed.
 */
export function ingestMissionSnapshot(
  acc: MissionRunAccumulator,
  snap: SimulationSnapshot,
  consoleEntries: ConsoleEntry[] = []
): void {
  acc.snapshotCount += 1;
  if (snap.simTimeMs > acc.maxSimTimeMs) {
    acc.maxSimTimeMs = snap.simTimeMs;
  }
  if (snap.errorMessage || snap.status === 'error') {
    acc.hadError = true;
  }
  if (snap.status === 'stopped' && acc.maxSimTimeMs > 0) {
    acc.stoppedAfterRunning = true;
  }
  if (snap.activeFile) {
    acc.seenSourceFiles.add(snap.activeFile.replace(/^\/+/, ''));
  }
  if (Array.isArray(snap.executedFiles)) {
    for (const f of snap.executedFiles) {
      acc.seenSourceFiles.add(f.replace(/^\/+/, ''));
    }
  }

  // Console entries
  for (const entry of consoleEntries) {
    if (acc._seenConsoleIds.has(entry.id)) continue;
    acc._seenConsoleIds.add(entry.id);
    if (entry.stream === 'stdout') {
      acc.stdoutCount += 1;
      if (acc.stdoutSample.length < 4096) {
        acc.stdoutSample += entry.text + '\n';
      }
    }
  }

  // micro:bit V2 Display, Buttons & Speaker
  const mb = snap.microbit;
  if (mb.displayOn && mb.displayPixels.some((v) => v > 0)) {
    acc.ledDisplayEverOn = true;
    acc.distinctLedFrames.add(mb.displayPixels.map((v) => (v > 0 ? '1' : '0')).join(''));
  }
  if (mb.buttonA || mb.buttonB || mb.touchLogo) {
    acc.buttonOrLogoEverPressed = true;
  }
  if (mb.speakerActiveFreqHz > 0) {
    acc.v2SpeakerEverPlayed = true;
  }

  // Maqueen Headlights
  const mq = snap.maqueen;
  if (mq.headlightLeft > 0) acc.headlightLeftEverOn = true;
  if (mq.headlightRight > 0) acc.headlightRightEverOn = true;
  if (
    (acc.headlightLeftEverOn || acc.headlightRightEverOn) &&
    mq.headlightLeft === 0 &&
    mq.headlightRight === 0
  ) {
    acc.headlightBothOffAfterOn = true;
  }

  // Maqueen 4x RGB Underglow (P15)
  let anyRgbOn = false;
  for (let i = 0; i < mq.rgbLeds.length; i++) {
    const [r, g, b] = mq.rgbLeds[i];
    if (r > 0 || g > 0 || b > 0) {
      acc.rgbIndicesEverLit.add(i);
      anyRgbOn = true;
    }
  }
  if (anyRgbOn) {
    acc.distinctRgbStates.add(mq.rgbLeds.map((c) => c.join(',')).join('|'));
  } else if (acc.rgbIndicesEverLit.size > 0) {
    acc.rgbClearedAfterLit = true;
  }

  // Maqueen P0 Buzzer
  if (mq.buzzerActive && mq.buzzerFreqHz > 0) {
    acc.buzzerDistinctFreqs.add(Math.round(mq.buzzerFreqHz));
  } else if (acc.buzzerDistinctFreqs.size > 0 && !mq.buzzerActive) {
    acc.buzzerStoppedAfterOn = true;
  }

  // Maqueen Motors (instantaneous + telemetry history)
  const checkMotorPair = (lSigned: number, rSigned: number) => {
    if (lSigned > 0 || rSigned > 0) acc.motorsEverForward = true;
    if (lSigned < 0 || rSigned < 0) acc.motorsEverBackward = true;
    if ((lSigned !== 0 || rSigned !== 0) && lSigned !== rSigned) {
      acc.differentialSpeedSeen = true;
    }
    if ((lSigned !== 0 || rSigned !== 0) && acc.irCodeEverDecoded) {
      acc.motorMovedAfterIr = true;
    }
    if (
      (acc.motorsEverForward || acc.motorsEverBackward) &&
      lSigned === 0 &&
      rSigned === 0
    ) {
      acc.motorsStoppedAfterMove = true;
    }
  };
  checkMotorPair(mq.leftMotor.signedSpeed, mq.rightMotor.signedSpeed);
  for (const pt of snap.telemetry) {
    checkMotorPair(pt.leftPwm, pt.rightPwm);
    if (pt.lineLeft === 0 || pt.lineRight === 0) acc.lineAnyBlackSeen = true;
    if (pt.lineLeft === 0 && pt.lineRight === 0) acc.lineBothBlackSeen = true;
    if (acc.lineBothBlackSeen && pt.lineLeft === 1 && pt.lineRight === 1) {
      acc.lineBothWhiteAfterBlack = true;
    }
    if (pt.ultrasonicCm !== null && pt.ultrasonicCm > 0) {
      if (pt.ultrasonicCm < 26) acc.ultrasonicBelow26Seen = true;
    }
  }

  // Servos
  if (mq.servo1Angle !== 90) {
    acc.servo1Moved = true;
    acc._lastServo1NonCenter = true;
  }
  if (mq.servo1Angle < acc.servo1MinAngle) acc.servo1MinAngle = mq.servo1Angle;
  if (mq.servo1Angle > acc.servo1MaxAngle) acc.servo1MaxAngle = mq.servo1Angle;
  if (acc._lastServo1NonCenter && mq.servo1Angle >= 75 && mq.servo1Angle <= 105) {
    acc.servo1ReturnedCenter = true;
  }

  // Line sensors & Ultrasonic & IR
  if (mq.lineLeft === 0 || mq.lineRight === 0) acc.lineAnyBlackSeen = true;
  if (mq.lineLeft === 0 && mq.lineRight === 0) acc.lineBothBlackSeen = true;
  if (acc.lineBothBlackSeen && mq.lineLeft === 1 && mq.lineRight === 1) {
    acc.lineBothWhiteAfterBlack = true;
  }
  if (mq.ultrasonicLastReadCm !== null && mq.ultrasonicLastReadCm > 0) {
    acc.ultrasonicReadSeen = true;
    if (mq.ultrasonicLastReadCm < acc.minUltrasonicReadCm) {
      acc.minUltrasonicReadCm = mq.ultrasonicLastReadCm;
    }
    if (mq.ultrasonicLastReadCm < 26) {
      acc.ultrasonicBelow26Seen = true;
    }
  }
  if (mq.lastIrCode !== null) {
    acc.irCodeEverDecoded = true;
  }

  // Arena Physics & Turning
  const robot = snap.arena.robot;
  if (robot.distanceTraveledMm > acc.maxDistanceMm) {
    acc.maxDistanceMm = robot.distanceTraveledMm;
  }
  if (robot.collisionCount > acc.maxCollisions) {
    acc.maxCollisions = robot.collisionCount;
  }
  if (robot.collided || robot.collisionCount > 0) {
    acc.hadWallOrObstacleCollision = true;
  }
  if (acc._lastThetaRad !== null) {
    const delta = Math.abs(normalizeAngleDelta(robot.thetaRad - acc._lastThetaRad));
    acc.cumulativeTurnDeg += (delta * 180) / Math.PI;
  }
  acc._lastThetaRad = robot.thetaRad;

  // Corridor Maze bottom-right goal ring detection (x > 920mm, y > 540mm, on black ring)
  if (
    snap.arena.sceneId === 'maze' &&
    robot.x >= 900 &&
    robot.y >= 520 &&
    (snap.arena.lineSensors.left === 0 || snap.arena.lineSensors.right === 0)
  ) {
    acc.reachedMazeGoalRing = true;
  }

  // Process I2C log so fast motor/servo writes between snapshots are always caught
  for (const tx of snap.recentI2C) {
    if (acc._seenI2CIds.has(tx.id)) continue;
    acc._seenI2CIds.add(tx.id);
    if (tx.sourceFile) {
      acc.seenSourceFiles.add(tx.sourceFile.replace(/^\/+/, ''));
    }
    if (tx.ok && tx.op === 'write' && tx.addr === 0x10 && tx.bytes.length >= 2) {
      const reg = tx.bytes[0];
      if (reg === 0x00 && tx.bytes.length >= 3) {
        const dir = tx.bytes[1];
        const pwm = tx.bytes[2];
        if (pwm > 0) {
          acc.i2cMotorLeftWritten = true;
          if (dir === 0) acc.motorsEverForward = true;
          else acc.motorsEverBackward = true;
          if (acc.irCodeEverDecoded) acc.motorMovedAfterIr = true;
        } else if (acc.motorsEverForward || acc.motorsEverBackward) {
          acc.motorsStoppedAfterMove = true;
        }
      } else if (reg === 0x02 && tx.bytes.length >= 3) {
        const dir = tx.bytes[1];
        const pwm = tx.bytes[2];
        if (pwm > 0) {
          acc.i2cMotorRightWritten = true;
          if (dir === 0) acc.motorsEverForward = true;
          else acc.motorsEverBackward = true;
          if (acc.irCodeEverDecoded) acc.motorMovedAfterIr = true;
        } else if (acc.motorsEverForward || acc.motorsEverBackward) {
          acc.motorsStoppedAfterMove = true;
        }
      } else if (reg === 0x14) {
        const angle = Math.max(0, Math.min(180, tx.bytes[1]));
        if (angle !== 90) {
          acc.servo1Moved = true;
          acc._lastServo1NonCenter = true;
        }
        if (angle < acc.servo1MinAngle) acc.servo1MinAngle = angle;
        if (angle > acc.servo1MaxAngle) acc.servo1MaxAngle = angle;
        if (acc._lastServo1NonCenter && angle >= 75 && angle <= 105) {
          acc.servo1ReturnedCenter = true;
        }
      }
    }
  }

  // Process Hardware Events log so brief LED, buzzer, speaker, and IR events are always caught
  for (const ev of snap.recentEvents) {
    if (acc._seenEventIds.has(ev.id)) continue;
    acc._seenEventIds.add(ev.id);
    if (ev.sourceFile) {
      acc.seenSourceFiles.add(ev.sourceFile.replace(/^\/+/, ''));
    }
    const msg = ev.message.toLowerCase();
    if (ev.category === 'audio') {
      if (msg.includes('speaker') || msg.includes('music')) {
        acc.v2SpeakerEverPlayed = true;
      }
      if (msg.includes('buzzer')) {
        const freqMatch = /(\d+(?:\.\d+)?)\s*hz/.exec(msg);
        if (freqMatch) {
          const hz = Math.round(Number(freqMatch[1]));
          if (hz > 0) acc.buzzerDistinctFreqs.add(hz);
        }
        if (msg.includes('off') || msg.includes('stop')) {
          if (acc.buzzerDistinctFreqs.size > 0) acc.buzzerStoppedAfterOn = true;
        }
      }
    } else if (ev.category === 'gpio') {
      if (msg.includes('left headlight') && msg.includes('on')) acc.headlightLeftEverOn = true;
      if (msg.includes('right headlight') && msg.includes('on')) acc.headlightRightEverOn = true;
      if (msg.includes('p8') && msg.includes('1')) acc.headlightLeftEverOn = true;
      if (msg.includes('p12') && msg.includes('1')) acc.headlightRightEverOn = true;
    } else if (ev.category === 'sensor') {
      if (msg.includes('nec ir') || msg.includes('ir code')) {
        acc.irCodeEverDecoded = true;
      }
      if (msg.includes('ultrasonic')) {
        acc.ultrasonicReadSeen = true;
      }
    } else if (ev.category === 'display') {
      acc.ledDisplayEverOn = true;
    }
  }
}

export function ingestMissionAudioCommand(
  acc: MissionRunAccumulator,
  cmd: AudioCommand
): void {
  if (cmd.source === 'microbit_speaker') {
    if (cmd.action === 'tone' && cmd.frequencyHz > 0) {
      acc.v2SpeakerEverPlayed = true;
    }
  } else if (cmd.source === 'maqueen_buzzer') {
    if (cmd.action === 'tone' && cmd.frequencyHz > 0) {
      acc.buzzerDistinctFreqs.add(Math.round(cmd.frequencyHz));
    } else if (cmd.action === 'stop' && acc.buzzerDistinctFreqs.size > 0) {
      acc.buzzerStoppedAfterOn = true;
    }
  }
}

export function evaluateMissionGoals(
  missionId: string,
  specs: MissionGoalSpec[],
  acc: MissionRunAccumulator,
  latest: SimulationSnapshot | null
): MissionVerificationResult {
  if (!latest) {
    return {
      missionId,
      goals: specs.map((g) => ({ id: g.id, label: g.label, passed: false })),
      passedCount: 0,
      totalCount: specs.length,
      allPassed: false,
      hadError: acc.hadError,
    };
  }

  const goals: MissionGoalStatus[] = specs.map((g) => ({
    id: g.id,
    label: g.label,
    passed: !acc.hadError && g.check(acc, latest),
  }));
  const passedCount = goals.filter((g) => g.passed).length;

  return {
    missionId,
    goals,
    passedCount,
    totalCount: goals.length,
    allPassed: goals.length > 0 && passedCount === goals.length && !acc.hadError,
    hadError: acc.hadError,
  };
}
