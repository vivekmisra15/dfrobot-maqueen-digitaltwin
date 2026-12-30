import { describe, expect, it } from 'vitest';
import { PHASE1_STARTER_PROJECTS } from '../../src/content/starterProjects';
import { MAQUEEN_LITE_V4_2_GEOMETRY } from '../../src/sim/physics/CalibrationProfiles';
import { resolveRobotCollisions } from '../../src/sim/physics/CollisionSolver';
import { sampleLineSensors } from '../../src/sim/physics/SensorSamplers';
import { SAB_SLOTS } from '../../src/sim/runtime/RuntimeProtocol';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import {
  ARENA_PRESETS,
  getArenaPresetById,
  sanitizeSceneDefinition,
} from '../../src/sim/world/presets';
import {
  createWorldMutationBuffer,
  WORLD_MUTATION_OP,
  WorldMutationBus,
} from '../../src/sim/world/WorldMutationBus';
import { WorldScene } from '../../src/sim/world/WorldScene';

describe('Phase 4 Interactive Environment Builder & 6 Preset Courses', () => {
  it('validates all 6 built-in preset courses have collision-free start poses and accurate sensors', () => {
    expect(ARENA_PRESETS).toHaveLength(6);
    const ids = ARENA_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      'open-practice',
      'straight-line-track',
      'curved-line-track',
      'obstacle-course',
      'maze',
      'multi-object-nav',
    ]);

    for (const def of ARENA_PRESETS) {
      const scene = new WorldScene(def);
      const col = resolveRobotCollisions(
        def.startPose.x,
        def.startPose.y,
        MAQUEEN_LITE_V4_2_GEOMETRY.collisionRadiusMm,
        0,
        0,
        scene
      );
      expect(col.collided, `${def.id} start pose must not overlap walls/obstacles`).toBe(false);
    }

    // Straight line track and curved line track both start centered over black tape (0, 0)
    for (const trackId of ['straight-line-track', 'curved-line-track']) {
      const def = getArenaPresetById(trackId);
      const scene = new WorldScene(def);
      const sample = sampleLineSensors(def.startPose, MAQUEEN_LITE_V4_2_GEOMETRY, scene);
      expect(sample.left).toBe(0);
      expect(sample.right).toBe(0);
    }
  });

  it('pushes and drains live mutations cleanly across WorldMutationBus SAB ring wrap-around', () => {
    const sab = createWorldMutationBuffer();
    expect(sab).not.toBeNull();
    const bus = new WorldMutationBus(sab!);

    // Push & drain 200 items (> 128 ring capacity) in batches to verify wrap-around
    let receivedSum = 0;
    for (let batch = 0; batch < 4; batch++) {
      for (let i = 0; i < 50; i++) {
        expect(bus.push(WORLD_MUTATION_OP.DRAW_CAPSULE, batch * 50 + i, 1, 2, 3, 11, 0)).toBe(true);
      }
      const drained = bus.drain((rec) => {
        receivedSum += rec.a;
      });
      expect(drained).toBe(50);
    }
    expect(receivedSum).toBe((199 * 200) / 2);
  });

  it('detects newly dropped, dragged, and deleted obstacles LIVE mid-run via WorldMutationBus', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    const mutSab = createWorldMutationBuffer()!;
    const mutBus = new WorldMutationBus(mutSab);

    const engine = new SimulationEngine({
      headless: true,
      controlView: view,
      worldMutationBus: mutBus,
      arenaScene: getArenaPresetById('open-practice'), // start (260, 400, East) -> emitter at x=302
      physicsMode: 'ideal',
    });

    // Schedule live arena edits while MicroPython is actively reading HC-SR04:
    // t=50ms: Drop a block at x=502 (exactly 20.0 cm ahead of emitter!)
    // t=150ms: Drag that block (index 0) to x=652 (35.0 cm ahead!)
    // t=250ms: Delete that block (index 0) -> returns to east wall (~89.8 cm!)
    let step = 0;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      if (step === 0 && simTimeUs >= 50_000) {
        step = 1;
        mutBus.push(WORLD_MUTATION_OP.ADD_OBSTACLE, 0, 502, 350, 80, 100, 1);
      } else if (step === 1 && simTimeUs >= 150_000) {
        step = 2;
        mutBus.push(WORLD_MUTATION_OP.UPDATE_OBSTACLE, 0, 652, 350, 80, 100);
      } else if (step === 2 && simTimeUs >= 250_000) {
        step = 3;
        mutBus.push(WORLD_MUTATION_OP.DELETE_OBSTACLE, 0);
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import sleep
import maqueen

d0 = maqueen.read_ultrasonic_distance()
sleep(80)
d1 = maqueen.read_ultrasonic_distance()
sleep(100)
d2 = maqueen.read_ultrasonic_distance()
sleep(100)
d3 = maqueen.read_ultrasonic_distance()
print("dists:", d0, d1, d2, d3)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const out = engine.consoleHistory.map((c) => c.text).join('\n');
    expect(out).toContain('dists: 89.8 20.0 35.0 89.8');
  });

  it('detects live mid-run floor tape painting and Clear Tape via P13/P14 line sensors', async () => {
    const sab = new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4);
    const view = new Int32Array(sab);
    const mutSab = createWorldMutationBuffer()!;
    const mutBus = new WorldMutationBus(mutSab);

    const engine = new SimulationEngine({
      headless: true,
      controlView: view,
      worldMutationBus: mutBus,
      arenaScene: getArenaPresetById('open-practice'), // start (260, 400) -> P13/P14 at (290, 392/408)
    });

    let stage = 0;
    const origTick = engine.maqueen.tick.bind(engine.maqueen);
    engine.maqueen.tick = (simTimeUs: number) => {
      if (stage === 0 && simTimeUs >= 40_000) {
        stage = 1;
        // Paint black tape directly across (270, 400) -> (320, 400), radius=14 mm (width 28 mm)
        mutBus.push(WORLD_MUTATION_OP.DRAW_CAPSULE, 270, 400, 320, 400, 14, 0);
      } else if (stage === 1 && simTimeUs >= 120_000) {
        stage = 2;
        mutBus.push(WORLD_MUTATION_OP.CLEAR_FLOOR);
      }
      origTick(simTimeUs);
    };

    const res = await engine.run([
      {
        name: 'main.py',
        content: `
from microbit import sleep
import maqueen

s0 = maqueen.read_line_sensors()
sleep(60)
s1 = maqueen.read_line_sensors()
sleep(80)
s2 = maqueen.read_line_sensors()
print("lines:", s0, s1, s2)
`,
      },
    ]);

    expect(res.completedNormally).toBe(true);
    expect(engine.consoleHistory.map((c) => c.text)).toContain(
      'lines: (1, 1) (0, 0) (1, 1)'
    );
    expect(engine.getSnapshot().arena.floorRevision).toBeGreaterThanOrEqual(2);
  });

  it('completes the Corridor Maze Navigator starter with 0 wall hits and detects the goal ring', async () => {
    const starter = PHASE1_STARTER_PROJECTS.find((p) => p.id === 'maze-wall-navigator');
    expect(starter).toBeDefined();

    const engine = new SimulationEngine({
      headless: true,
      arenaScene: getArenaPresetById('maze'),
      physicsMode: 'ideal',
      maxHeadlessSimUs: 25_000_000, // plenty of virtual time to traverse full S-maze
    });

    const res = await engine.run(starter!.files);
    expect(res.completedNormally).toBe(true);
    expect(res.errorMessage).toBeNull();

    const logs = engine.consoleHistory.map((c) => c.text).join('\n');
    const snap = engine.getSnapshot();
    expect(logs).toContain('Wall at');
    expect(logs).toContain('Goal ring detected');
    expect(snap.arena.robot.collisionCount).toBe(0);
    expect(snap.arena.robot.distanceTraveledMm).toBeGreaterThan(2500);
  });

  it('maintains strictly increasing global floorRevision across Undo/new WorldScene instances and sanitizes malformed JSON', () => {
    const def = getArenaPresetById('open-practice');
    const sceneA = new WorldScene(def);
    const sceneB = new WorldScene(def);
    // Repeated Undo creating fresh WorldScene instances with same sceneId must NEVER collide on floorRevision!
    expect(sceneB.floorRevision).toBeGreaterThan(sceneA.floorRevision);
    const revBeforePaint = sceneB.floorRevision;
    sceneB.appendFreehandSegment(200, 200, 300, 200, 22, 0);
    expect(sceneB.floorRevision).toBeGreaterThan(revBeforePaint);

    // sanitizeSceneDefinition rejects non-objects & missing arrays, and safely repairs missing startPose / NaN fields
    expect(sanitizeSceneDefinition(null)).toBeNull();
    expect(sanitizeSceneDefinition({ obstacles: 'bad' })).toBeNull();

    const repaired = sanitizeSceneDefinition({
      name: 'Partial Import',
      widthMm: -50,
      startPose: { x: Number.NaN, y: 99999 },
      obstacles: [
        { id: 'b1', kind: 'rect', x: 50, y: 50, width: 100, height: 80 },
        { id: 'bad', kind: 'triangle' },
      ],
      floorStrokes: [{ kind: 'polyline', color: 0, widthMm: 22, points: [{ x: 10, y: 10 }] }],
    });
    expect(repaired).not.toBeNull();
    expect(repaired!.widthMm).toBe(400); // clamped safely
    expect(Number.isFinite(repaired!.startPose.x)).toBe(true);
    expect(repaired!.startPose.y).toBeLessThanOrEqual(repaired!.heightMm - 45);
    expect(repaired!.obstacles).toHaveLength(1);
    expect(repaired!.floorStrokes).toHaveLength(0); // invalid 1-point polyline dropped
  });
});
