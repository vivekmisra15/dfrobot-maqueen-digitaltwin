import { describe, expect, it } from 'vitest';
import {
  computeMaxLinearSpeedMmPerSec,
  IDEAL_CALIBRATION_PROFILE,
  MAQUEEN_LITE_V4_2_GEOMETRY,
  REALISTIC_CALIBRATION_PROFILE,
} from '../../src/sim/physics/CalibrationProfiles';
import { resolveRobotCollisions } from '../../src/sim/physics/CollisionSolver';
import {
  DifferentialDrive,
  thetaRadToCompassDegrees,
} from '../../src/sim/physics/DifferentialDrive';
import {
  castUltrasonicCone,
  sampleLineSensors,
} from '../../src/sim/physics/SensorSamplers';
import { getArenaPresetById } from '../../src/sim/world/presets';
import { WorldScene } from '../../src/sim/world/WorldScene';

describe('Differential-Drive Physics, Collisions & Arena Sensors (Phase 3 Unit)', () => {
  it('computes exact straight travel and clockwise right turn in Ideal Mode', () => {
    const drive = new DifferentialDrive(
      { x: 200, y: 400, thetaRad: 0 },
      IDEAL_CALIBRATION_PROFILE
    );
    const maxV = computeMaxLinearSpeedMmPerSec(IDEAL_CALIBRATION_PROFILE);
    // Step 1.0 second forward at full PWM (255, 255) in 2 ms ticks
    const dt = 0.002;
    for (let i = 0; i < 500; i++) {
      const p = drive.proposeStep(255, 255, dt);
      drive.commitStep(p, p.nextX, p.nextY, false, null, 0);
    }

    const st = drive.getState();
    expect(st.x).toBeCloseTo(200 + maxV, 1);
    expect(st.y).toBeCloseTo(400, 3);
    expect(st.thetaRad).toBeCloseTo(0, 5);
    expect(thetaRadToCompassDegrees(st.thetaRad)).toBe(90); // East = 90°

    // Now spin clockwise (Left=+160, Right=-160): omega = (vL - vR)/trackWidth > 0 -> South (180°)
    const turnStart = st.thetaRad;
    for (let i = 0; i < 155; i++) {
      const p = drive.proposeStep(160, -160, dt);
      drive.commitStep(p, p.nextX, p.nextY, false, null, 0);
    }
    expect(drive.getState().thetaRad).toBeGreaterThan(turnStart + 1.4);
    expect(thetaRadToCompassDegrees(drive.getState().thetaRad)).toBeGreaterThan(170);
  });

  it('models PWM deadzone, 65 ms inertia lag, and L/R motor asymmetry in Realistic Mode', () => {
    const drive = new DifferentialDrive(
      { x: 200, y: 400, thetaRad: 0 },
      REALISTIC_CALIBRATION_PROFILE
    );
    const dt = 0.002;

    // Below breakaway deadzone (PWM 20 < 32) -> robot stays stationary
    for (let i = 0; i < 100; i++) {
      const p = drive.proposeStep(20, 20, dt);
      drive.commitStep(p, p.nextX, p.nextY, false, null, 0);
    }
    expect(drive.getState().x).toBeCloseTo(200, 5);
    expect(drive.getState().linearSpeedMmPerSec).toBe(0);

    // Command equal PWM (200, 200): velocity ramps up with inertia and drifts slightly right (leftGain > rightGain)
    const pFirst = drive.proposeStep(200, 200, dt);
    const steadyTarget =
      (200 / 255) * computeMaxLinearSpeedMmPerSec(REALISTIC_CALIBRATION_PROFILE);
    expect(pFirst.vLeftMmPerSec).toBeGreaterThan(0);
    expect(pFirst.vLeftMmPerSec).toBeLessThan(steadyTarget * 0.1); // Inertia lag prevents instant jump

    for (let i = 0; i < 500; i++) {
      const p = drive.proposeStep(200, 200, dt);
      drive.commitStep(p, p.nextX, p.nextY, false, null, 0);
    }
    // Right motor gain = 0.965 < Left gain = 1.0 -> gentle clockwise drift (thetaRad > 0)
    expect(drive.getState().thetaRad).toBeGreaterThan(0.05);
  });

  it('resolves boundary walls, rectangular blocks, and circular pillars cleanly', () => {
    const scene = new WorldScene(getArenaPresetById('obstacle-course'));
    const r = MAQUEEN_LITE_V4_2_GEOMETRY.collisionRadiusMm; // 43 mm

    // 1. West wall clamp
    const wallHit = resolveRobotCollisions(10, 400, r, -150, 0, scene);
    expect(wallHit.collided).toBe(true);
    expect(wallHit.x).toBe(r);
    expect(wallHit.hitObstacleId).toBe('wall-west');
    expect(wallHit.impactSpeedMmPerSec).toBeCloseTo(150, 1);

    // 2. Rectangular obstacle (Block A: x=470..560, y=320..480)
    const rectHit = resolveRobotCollisions(440, 400, r, 200, 0, scene);
    expect(rectHit.collided).toBe(true);
    expect(rectHit.hitObstacleId).toBe('obs-front-box');
    expect(rectHit.x).toBeCloseTo(470 - r, 2);

    // 3. Circular pillar (Pillar 1: cx=760, cy=220, radius=58)
    const circleHit = resolveRobotCollisions(760 - 80, 220, r, 120, 0, scene);
    expect(circleHit.collided).toBe(true);
    expect(circleHit.hitObstacleId).toBe('obs-top-pillar');
    expect(Math.hypot(circleHit.x - 760, circleHit.y - 220)).toBeCloseTo(r + 58, 2);
  });

  it('samples P13/P14 line sensors accurately from WorldScene floorGrid', () => {
    const scene = new WorldScene(getArenaPresetById('curved-line-track'));

    // Start pose (460, 180, theta=0): centered directly over top horizontal 22mm black tape
    const centered = sampleLineSensors(
      { x: 460, y: 180, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene
    );
    expect(centered.left).toBe(0);
    expect(centered.right).toBe(0);

    // Shifted slightly South (+y = 188): Left sensor (y=180) on black, Right sensor (y=196) on white
    const driftRight = sampleLineSensors(
      { x: 460, y: 188, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene
    );
    expect(driftRight.left).toBe(0);
    expect(driftRight.right).toBe(1);

    // Shifted slightly North (-y = 172): Left sensor (y=164) on white, Right sensor (y=180) on black
    const driftLeft = sampleLineSensors(
      { x: 460, y: 172, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene
    );
    expect(driftLeft.left).toBe(1);
    expect(driftLeft.right).toBe(0);

    // Center of white arena interior -> both white (1, 1)
    const whiteFloor = sampleLineSensors(
      { x: 600, y: 400, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene
    );
    expect(whiteFloor.left).toBe(1);
    expect(whiteFloor.right).toBe(1);
  });

  it('casts a 9-ray ±15° ultrasonic cone against obstacles and walls accurately', () => {
    const scene = new WorldScene(getArenaPresetById('obstacle-course'));
    // Robot at (180, 400, East) -> emitter at x = 180 + 42 = 222 mm; Block A left face at x = 470 mm
    // Exact straight distance = 470 - 222 = 248 mm = 24.8 cm!
    const cone = castUltrasonicCone(
      { x: 180, y: 400, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene,
      0,
      0
    );
    expect(cone.rays).toHaveLength(MAQUEEN_LITE_V4_2_GEOMETRY.ultrasonicRayCount);
    expect(cone.distanceCm).toBeCloseTo(24.8, 1);
    expect(cone.hitPoint).not.toBeNull();

    // Deterministic noise produces identical values for the same seedTick
    const n1 = castUltrasonicCone(
      { x: 180, y: 400, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene,
      0.3,
      42
    );
    const n2 = castUltrasonicCone(
      { x: 180, y: 400, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene,
      0.3,
      42
    );
    expect(n1.distanceCm).toBe(n2.distanceCm);

    // Emitter touching or slightly overlapping circular pillar surface must clamp to 2.0 cm (not far exit ~11.6 cm!)
    const touchingPillar = castUltrasonicCone(
      { x: 760 - 58 - 41.5, y: 220, thetaRad: 0 },
      MAQUEEN_LITE_V4_2_GEOMETRY,
      scene,
      0,
      0
    );
    expect(touchingPillar.distanceCm).toBe(2.0);
  });
});
