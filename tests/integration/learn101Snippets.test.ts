import { describe, expect, it } from 'vitest';
import {
  LIVE_PREVIEW_SNIPPET,
  MAQUEEN_101_HOTSPOTS,
  MICROBIT_101_HOTSPOTS,
  PYTHON_101_CARDS,
} from '../../src/content/learn101Content';
import { WORKBENCH_102_TOUR_STEPS, WORKBENCH_TOUR_STEPS } from '../../src/content/tourSteps';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import { getArenaPresetById } from '../../src/sim/world/presets';

describe('v1.1 Learn 101 Snippets & Live Preview Execution Verification', () => {
  it('verifies all micro:bit V2 101, Maqueen Lite 101, and Live Preview snippets execute cleanly', async () => {
    expect(MICROBIT_101_HOTSPOTS.length).toBe(6);
    expect(MAQUEEN_101_HOTSPOTS.length).toBe(8);
    expect(PYTHON_101_CARDS.length).toBe(4);
    expect(WORKBENCH_TOUR_STEPS.length).toBe(6);
    expect(WORKBENCH_102_TOUR_STEPS.length).toBe(5);

    const allSnippets = [
      {
        title: LIVE_PREVIEW_SNIPPET.title,
        code: LIVE_PREVIEW_SNIPPET.code,
        arenaId: LIVE_PREVIEW_SNIPPET.arenaId,
      },
      ...MICROBIT_101_HOTSPOTS.map((h) => ({
        title: h.snippetTitle,
        code: h.snippetCode,
        arenaId: h.snippetArenaId,
      })),
      ...MAQUEEN_101_HOTSPOTS.map((h) => ({
        title: h.snippetTitle,
        code: h.snippetCode,
        arenaId: h.snippetArenaId,
      })),
    ];

    for (const item of allSnippets) {
      const arena = getArenaPresetById(item.arenaId ?? 'open-practice');
      const engine = new SimulationEngine({
        headless: true,
        arenaScene: arena,
        physicsMode: 'ideal',
        maxHeadlessSimUs: 10_000_000,
      });

      const res = await engine.run([{ name: 'main.py', content: item.code }]);
      expect(res.errorMessage, `Snippet "${item.title}" failed: ${res.errorMessage}`).toBeNull();
      expect(res.completedNormally, `Snippet "${item.title}" did not finish normally`).toBe(true);
    }
  });
});
