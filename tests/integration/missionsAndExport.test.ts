import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MicropythonFsHex } from '@microbit/microbit-fs';
import { describe, expect, it } from 'vitest';
import { GUIDED_MISSIONS } from '../../src/content/starterProjects';
import { buildMicrobitV2Hex } from '../../src/export/microbitHexExport';
import { instrumentPythonSource } from '../../src/sim/runtime/instrumentPython';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import { getArenaPresetById } from '../../src/sim/world/presets';

const V2_FIRMWARE_PATH = resolve(
  process.cwd(),
  'public/firmware/micropython-microbit-v2.hex'
);

describe('Phase 5: All 17 Guided Missions, Line Attribution, Telemetry & .hex Export', () => {
  it('verifies every guided mission has complete educational metadata and executes with zero errors', async () => {
    expect(GUIDED_MISSIONS.length).toBeGreaterThanOrEqual(14);

    // Finite missions must complete normally; continuous interactive loops stop cleanly at time cap
    const continuousMissionIds = new Set([
      'microbit-buttons-music',
      'black-line-follower',
      'ultrasonic-obstacle-avoidance',
      'ir-remote-control',
      'maqueen-hardware-showcase',
      'infinite-loop-safety',
    ]);

    for (const mission of GUIDED_MISSIONS) {
      expect(mission.goal.length).toBeGreaterThan(10);
      expect(mission.hardware.length).toBeGreaterThan(0);
      expect(mission.expectedBehavior.length).toBeGreaterThan(10);
      expect(mission.observe.length).toBeGreaterThan(10);

      const arena = getArenaPresetById(mission.recommendedArenaId ?? 'open-practice');
      const maxSimUs =
        mission.id === 'maze-wall-navigator'
          ? 25_000_000
          : continuousMissionIds.has(mission.id)
          ? 2_000_000
          : 15_000_000;

      const engine = new SimulationEngine({
        headless: true,
        arenaScene: arena,
        physicsMode: 'ideal',
        maxHeadlessSimUs: maxSimUs,
      });

      const res = await engine.run(mission.files);
      expect(res.errorMessage, `Mission ${mission.title} failed: ${res.errorMessage}`).toBeNull();
      if (!continuousMissionIds.has(mission.id)) {
        expect(res.completedNormally, `Mission ${mission.title} did not complete normally`).toBe(
          true
        );
      }
    }
  });

  it('preserves exact line numbers with statement line hooks, attributes I2C lines, and records telemetry', async () => {
    const src = [
      'from microbit import *',
      'i2c.init()',
      'x = 1',
      'if x == 1:',
      '    i2c.write(0x10, bytearray([0, 0, 150]))',
      '    sleep(250)',
      'i2c.write(0x10, bytearray([0, 0, 0]))',
    ].join('\n');

    const instrumented = instrumentPythonSource(src, 'main.py', { enableLineHooks: true });
    expect(instrumented.split('\n')).toHaveLength(src.split('\n').length);

    const engine = new SimulationEngine({ headless: true });
    const res = await engine.run([{ name: 'main.py', content: src }]);
    expect(res.completedNormally).toBe(true);

    const snap = engine.getSnapshot();
    // Exact source-line attribution on line 5 & line 7 I2C motor writes!
    const writeLine5 = snap.recentI2C.find((t) => t.op === 'write' && t.sourceLine === 5);
    const writeLine7 = snap.recentI2C.find((t) => t.op === 'write' && t.sourceLine === 7);
    expect(writeLine5).toBeDefined();
    expect(writeLine5?.sourceFile).toBe('main.py');
    expect(writeLine7).toBeDefined();

    // Telemetry strip-chart ring recorded >= 5 samples during 250ms sleep (every 50ms)
    expect(snap.telemetry.length).toBeGreaterThanOrEqual(5);
    expect(snap.telemetry.some((p) => p.leftPwm === 150 && p.leftSpeedCmS > 10)).toBe(true);
  });

  it('builds a valid flashable BBC micro:bit V2 .hex file and round-trips all bundled Python modules', () => {
    const firmwareHex = readFileSync(V2_FIRMWARE_PATH, 'utf-8');
    expect(firmwareHex.length).toBeGreaterThan(500_000);

    // 1. Project importing maqueen + custom helper module -> auto-bundles built-in maqueen.py
    const built = buildMicrobitV2Hex(firmwareHex, [
      {
        name: 'main.py',
        content: 'import maqueen\nimport my_helpers\nmaqueen.motor_stop()\n',
      },
      {
        name: 'my_helpers.py',
        content: 'def hi():\n    return 42\n',
      },
    ]);

    expect(built.bundledFiles).toContain('maqueen.py (built-in)');
    expect(built.bundledFiles).toContain('main.py');
    expect(built.bundledFiles).toContain('my_helpers.py');
    expect(built.usedBytes).toBeGreaterThan(0);
    expect(built.usedBytes).toBeLessThan(built.totalBytes);

    // Round-trip inspect the generated .hex using official @microbit/microbit-fs
    const verifyFs = new MicropythonFsHex(firmwareHex);
    const imported = verifyFs.importFilesFromIntelHex(built.hex);
    expect(imported).toContain('main.py');
    expect(imported).toContain('my_helpers.py');
    expect(imported).toContain('maqueen.py');
    expect(verifyFs.read('my_helpers.py')).toContain('return 42');
    expect(verifyFs.read('maqueen.py')).toContain('def motor_run(');

    // 2. Raw microbit-only script (no import maqueen) -> does NOT bundle maqueen.py
    const rawBuilt = buildMicrobitV2Hex(firmwareHex, [
      {
        name: 'main.py',
        content: 'from microbit import *\ni2c.write(0x10, bytearray([0, 0, 50]))\n',
      },
    ]);
    expect(rawBuilt.bundledFiles).toEqual(['main.py']);

    // 3. Student custom maqueen.py overrides built-in maqueen.py cleanly
    const customOverride = buildMicrobitV2Hex(firmwareHex, [
      { name: 'main.py', content: 'import maqueen\n' },
      { name: 'maqueen.py', content: 'CUSTOM_MARKER = 999\n' },
    ]);
    const verifyOverride = new MicropythonFsHex(firmwareHex);
    verifyOverride.importFilesFromIntelHex(customOverride.hex);
    expect(verifyOverride.read('maqueen.py')).toContain('CUSTOM_MARKER = 999');

    // 4. Oversized project produces a clear student-friendly filesystem limit error
    const huge = 'x = "' + 'A'.repeat(40_000) + '"\n';
    expect(() =>
      buildMicrobitV2Hex(firmwareHex, [{ name: 'main.py', content: huge }])
    ).toThrow(/filesystem|space|limit/i);
  });

  it('tracks multi-file line attribution across custom modules and captures telemetry on short runs', async () => {
    const engine = new SimulationEngine({ headless: true });

    const res = await engine.run([
      {
        name: 'main.py',
        content: [
          'import helper_mod',
          'x = [',
          '    1,',
          '    2,',
          ']',
          'helper_mod.nudge()',
        ].join('\n'),
      },
      {
        name: 'helper_mod.py',
        content: [
          'from microbit import i2c',
          'def nudge():',
          '    """Multi-line',
          '    docstring"""',
          '    i2c.write(0x10, bytearray([0, 0, 90]))',
          '    return True',
        ].join('\n'),
      },
    ]);

    expect(res.completedNormally).toBe(true);
    const snap = engine.getSnapshot();
    const helperWrite = snap.recentI2C.find((t) => t.op === 'write' && t.sourceFile === 'helper_mod.py');
    expect(helperWrite).toBeDefined();
    expect(helperWrite?.sourceLine).toBe(5);
    // Even with zero sleep(), initial t=0 + final telemetry samples are captured (>= 2 points)
    expect(snap.telemetry.length).toBeGreaterThanOrEqual(2);
  });
});
