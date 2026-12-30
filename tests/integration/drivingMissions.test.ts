import { describe, expect, it } from 'vitest';
import { PHASE1_STARTER_PROJECTS } from '../../src/content/starterProjects';
import { SAB_SLOTS } from '../../src/sim/runtime/RuntimeProtocol';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import { getArenaPresetById } from '../../src/sim/world/presets';

function getStarterFiles(id: string) {
  const s = PHASE1_STARTER_PROJECTS.find((p) => p.id === id);
  if (!s) throw new Error(`Missing starter ${id}`);
  return s.files;
}

describe('Phase 3 Headless Driving Missions & Physics Regression', () => {
  it('completes Square Drive Pattern accurately and bit-for-bit deterministically', async () => {
    const files = getStarterFiles('square-drive-pattern');
    const arena = getArenaPresetById('open-practice');

    const runSquare = async () => {
      const engine = new SimulationEngine({
        headless: true,
        arenaScene: arena,
        physicsMode: 'ideal',
      });
      const res = await engine.run(files);
      expect(res.completedNormally).toBe(true);
      expect(res.errorMessage).toBeNull();
      return engine.getSnapshot();
    };

    const snap1 = await runSquare();
    const snap2 = await runSquare();

    // Bit-for-bit deterministic pose, odometer, and trail
    expect(snap1.arena.robot).toEqual(snap2.arena.robot);
    expect(snap1.simTimeMs).toBe(snap2.simTimeMs);

    // Closed square returns close to startPose (260, 400) facing East (90°)
    const distFromStart = Math.hypot(
      snap1.arena.robot.x - arena.startPose.x,
      snap1.arena.robot.y - arena.startPose.y
    );
    expect(distFromStart).toBeLessThan(15);
    expect(Math.abs(snap1.arena.robot.compassHeading - 90)).toBeLessThanOrEqual(3);
    expect(snap1.arena.robot.distanceTraveledMm).toBeGreaterThan(900);
    expect(snap1.arena.robot.collisionCount).toBe(0);
  });

  it('drives raw I2C script (Left=50, Right=20) differently in Ideal vs Realistic Mode', async () => {
    const rawI2cProgram = [
      {
        name: 'main.py',
        content: `
from microbit import *
i2c.init()
try:
    i2c.write(0x10, bytearray([0, 0, 50]))
    i2c.write(0x10, bytearray([2, 0, 20]))
    sleep(800)
finally:
    i2c.write(0x10, bytearray([0, 0, 0]))
    i2c.write(0x10, bytearray([2, 0, 0]))
`,
      },
    ];

    const openArena = getArenaPresetById('open-practice');

    // Ideal Mode: both motors spin (50 & 20) -> gentle clockwise arc (+thetaRad, +y)
    const idealEngine = new SimulationEngine({
      headless: true,
      arenaScene: openArena,
      physicsMode: 'ideal',
    });
    const resIdeal = await idealEngine.run(rawI2cProgram);
    expect(resIdeal.completedNormally).toBe(true);
    const rIdeal = idealEngine.getSnapshot().arena.robot;
    expect(rIdeal.x).toBeGreaterThan(openArena.startPose.x + 20);
    expect(rIdeal.y).toBeGreaterThan(openArena.startPose.y + 3);
    expect(rIdeal.thetaRad).toBeGreaterThan(0.2);

    // Realistic Mode: Right PWM=20 < deadzone 32 stalls right wheel -> sharper pivot with shorter linear advance
    const realEngine = new SimulationEngine({
      headless: true,
      arenaScene: openArena,
      physicsMode: 'realistic',
    });
    const resReal = await realEngine.run(rawI2cProgram);
    expect(resReal.completedNormally).toBe(true);
    const rReal = realEngine.getSnapshot().arena.robot;
    expect(rReal.thetaRad).toBeGreaterThan(rIdeal.thetaRad);
    expect(rReal.distanceTraveledMm).toBeLessThan(rIdeal.distanceTraveledMm);
  });

  it('follows the Curved Line-Following Track autonomously with live P13/P14 floor sampling', async () => {
    const engine = new SimulationEngine({
      headless: true,
      arenaScene: getArenaPresetById('curved-line-track'),
      physicsMode: 'ideal',
      maxHeadlessSimUs: 6_000_000, // 6 virtual seconds of autonomous tracking
    });

    const res = await engine.run(getStarterFiles('black-line-follower'));
    expect(res.errorMessage).toBeNull();
    expect(res.stoppedByUser).toBe(true); // bounded by maxHeadlessSimUs

    const snap = engine.getSnapshot();
    // Should drive > 800 mm smoothly along the top straight AND curve around the right bend without hitting walls!
    expect(snap.arena.robot.distanceTraveledMm).toBeGreaterThan(800);
    expect(snap.arena.robot.collisionCount).toBe(0);
    // Should have rounded the east bend so heading turned significantly South/West (not stuck going East)
    expect(snap.arena.robot.y).toBeGreaterThan(260);
    // At least one line sensor should still be tracking the black tape (or closely on track)
    expect(snap.arena.lineSensors.left === 0 || snap.arena.lineSensors.right === 0).toBe(true);
  });

  it('detects Block A and avoids obstacles autonomously on the Obstacle Avoidance Course', async () => {
    const engine = new SimulationEngine({
      headless: true,
      arenaScene: getArenaPresetById('obstacle-course'),
      physicsMode: 'ideal',
      maxHeadlessSimUs: 6_000_000, // 6 virtual seconds
    });

    const res = await engine.run(getStarterFiles('ultrasonic-obstacle-avoidance'));
    expect(res.errorMessage).toBeNull();

    const snap = engine.getSnapshot();
    const logs = engine.consoleHistory.map((c) => c.text).join('\n');

    // Robot must have detected Block A via HC-SR04 and executed avoidance maneuvers with ZERO collisions!
    expect(logs).toContain('Obstacle at');
    expect(snap.arena.robot.collisionCount).toBe(0);
    expect(snap.arena.robot.distanceTraveledMm).toBeGreaterThan(500);
  });

  it('couples physical compass heading and collision impact shock to micro:bit V2 IMU', async () => {
    const engine = new SimulationEngine({
      headless: true,
      arenaScene: getArenaPresetById('obstacle-course'),
      physicsMode: 'ideal',
    });

    // Drive straight into Block A (24.8 cm ahead) at full speed -> verify compass + wall impact shake gesture
    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import *
import maqueen

print("start_heading:", compass.heading())
maqueen.set_motor_speed(220, 220)
sleep(1400)
maqueen.motor_stop()
print("shake_detected:", accelerometer.was_gesture("shake"))
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((c) => c.text);
    expect(out).toContain('start_heading: 90');
    expect(out).toContain('shake_detected: True');

    const snap = engine.getSnapshot();
    expect(snap.arena.robot.collisionCount).toBeGreaterThanOrEqual(1);
    expect(snap.arena.robot.hitObstacleId).toBe('obs-front-box');
  });

  it('switches Ideal <-> Realistic physics live mid-run via SharedArrayBuffer slot', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    const engine = new SimulationEngine({
      headless: true,
      controlView: view,
      arenaScene: getArenaPresetById('open-practice'),
      physicsMode: 'ideal',
    });

    // Flip SAB PHYSICS_MODE from 0 (ideal) to 1 (realistic) at t >= 100ms
    let switched = false;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      if (!switched && simTimeUs >= 100_000) {
        switched = true;
        Atomics.store(view, SAB_SLOTS.PHYSICS_MODE, 1);
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
from microbit import sleep
maqueen.set_motor_speed(200, 200)
sleep(250)
maqueen.motor_stop()
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.getSnapshot().arena.physicsMode).toBe('realistic');
  });

  it('reports 0 ground speed when blocked nose-first against an obstacle and resets pose live via SAB', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    const arena = getArenaPresetById('obstacle-course');
    const engine = new SimulationEngine({
      headless: true,
      controlView: view,
      arenaScene: arena,
      physicsMode: 'ideal',
    });

    // Drive straight into Block A until wedged, verify ground speed drops to ~0, then trigger live SAB Start Pose reset!
    let poseResetSent = false;
    let speedWhileBlocked = -1;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      const r = engine.drive.getState();
      if (r.collided && speedWhileBlocked < 0 && simTimeUs >= 1_200_000) {
        speedWhileBlocked = Math.abs(r.linearSpeedMmPerSec);
      }
      if (!poseResetSent && simTimeUs >= 1_300_000) {
        poseResetSent = true;
        Atomics.add(view, SAB_SLOTS.RESET_POSE_SEQ, 1);
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
import maqueen
from microbit import sleep
maqueen.set_motor_speed(220, 220)
sleep(1320)
maqueen.motor_stop()
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(speedWhileBlocked).toBeGreaterThanOrEqual(0);
    expect(speedWhileBlocked).toBeLessThan(1);

    // After mid-run Start Pose reset at 1300 ms, robot only moved ~20 ms (~5 mm) from startPose (180, 400)!
    const finalRobot = engine.getSnapshot().arena.robot;
    expect(finalRobot.x).toBeLessThan(arena.startPose.x + 20);
    expect(finalRobot.collisionCount).toBe(0);
  });
});
