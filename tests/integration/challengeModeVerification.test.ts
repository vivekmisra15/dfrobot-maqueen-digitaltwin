import { describe, expect, it } from 'vitest';
import { getMissionChallenge } from '../../src/content/missionChallenges';
import { GUIDED_MISSIONS } from '../../src/content/starterProjects';
import {
  createMissionRunAccumulator,
  evaluateMissionGoals,
  ingestMissionAudioCommand,
  ingestMissionSnapshot,
} from '../../src/sim/missions/MissionVerifier';
import {
  SAB_SLOTS,
  type ConsoleEntry,
  type SimulationSnapshot,
} from '../../src/sim/runtime/RuntimeProtocol';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import { getArenaPresetById } from '../../src/sim/world/presets';

async function runMissionWithVerifier(
  missionId: string,
  files: Array<{ name: string; content: string }>,
  opts: {
    arenaId?: string;
    maxSimUs: number;
    onVirtualTickHook?: (controlView: Int32Array, simTimeMs: number) => void;
  }
) {
  const challenge = getMissionChallenge(missionId)!;
  const arena = getArenaPresetById(opts.arenaId ?? 'open-practice');
  const acc = createMissionRunAccumulator(files);
  const allConsole: ConsoleEntry[] = [];
  let latestSnap: SimulationSnapshot | null = null;
  let lastSampleMs = -50;
  const controlView = new Int32Array(new SharedArrayBuffer(SAB_SLOTS.TOTAL_SLOTS * 4));
  // Default compass to -1 (Auto-follow physical Arena heading)
  Atomics.store(controlView, SAB_SLOTS.COMPASS_HEADING, -1);

  const engine = new SimulationEngine({
    headless: true,
    controlView,
    arenaScene: arena,
    physicsMode: 'ideal',
    maxHeadlessSimUs: opts.maxSimUs,
    onConsole: (entries) => {
      allConsole.push(...entries);
    },
    onAudio: (cmd) => {
      ingestMissionAudioCommand(acc, cmd);
    },
    onVirtualTick: (simTimeMs) => {
      opts.onVirtualTickHook?.(controlView, simTimeMs);
      if (simTimeMs - lastSampleMs >= 50) {
        lastSampleMs = simTimeMs;
        const snap = engine.getSnapshot();
        latestSnap = snap;
        ingestMissionSnapshot(acc, snap, allConsole);
      }
    },
  });

  const res = await engine.run(files);
  const finalSnap = engine.getSnapshot();
  latestSnap = finalSnap;
  ingestMissionSnapshot(acc, finalSnap, allConsole);

  const verification = evaluateMissionGoals(missionId, challenge.goals, acc, latestSnap);
  return { res, verification };
}

describe('v1.2 Full 17×2 Challenge Mode & Automated Goal Verification Suite', () => {
  it('verifies ALL 17 full mission solutions achieve 100% goals passing', async () => {
    for (const mission of GUIDED_MISSIONS) {
      const maxSimUs =
        mission.id === 'maze-wall-navigator'
          ? 25_000_000
          : mission.id === 'square-drive-pattern'
          ? 12_000_000
          : mission.id === 'black-line-follower' ||
            mission.id === 'ultrasonic-obstacle-avoidance'
          ? 6_000_000
          : mission.id === 'microbit-buttons-music' ||
            mission.id === 'ir-remote-control' ||
            mission.id === 'maqueen-hardware-showcase' ||
            mission.id === 'infinite-loop-safety'
          ? 3_000_000
          : 15_000_000;

      let injected = false;
      const { res, verification } = await runMissionWithVerifier(mission.id, mission.files, {
        arenaId: mission.recommendedArenaId,
        maxSimUs,
        onVirtualTickHook: (controlView, simTimeMs) => {
          if (mission.id === 'microbit-buttons-music') {
            if (!injected && simTimeMs >= 100) {
              injected = true;
              Atomics.store(controlView, SAB_SLOTS.BUTTON_A, 1);
              Atomics.add(controlView, SAB_SLOTS.BUTTON_A_PRESSES, 1);
            } else if (injected && simTimeMs >= 220) {
              Atomics.store(controlView, SAB_SLOTS.BUTTON_A, 0);
            }
          } else if (mission.id === 'ir-remote-control') {
            if (!injected && simTimeMs >= 60) {
              injected = true;
              // 0x0A = DFRobot IR_UP (Forward)
              Atomics.store(controlView, SAB_SLOTS.MAQUEEN_IR_CODE, 0x0a);
              Atomics.add(controlView, SAB_SLOTS.MAQUEEN_IR_SEQ, 1);
            }
          }
        },
      });

      expect(res.errorMessage, `Solution ${mission.title} errored: ${res.errorMessage}`).toBeNull();
      const failedGoals = verification.goals.filter((g) => !g.passed).map((g) => g.label);
      expect(
        verification.allPassed,
        `Solution ${mission.title} missed goals: ${failedGoals.join('; ')}`
      ).toBe(true);
    }
  });

  it('verifies ALL 17 untouched Challenge scaffolds run without syntax errors and do NOT falsely pass', async () => {
    for (const mission of GUIDED_MISSIONS) {
      const challenge = getMissionChallenge(mission.id)!;
      const { res, verification } = await runMissionWithVerifier(
        mission.id,
        challenge.challengeFiles,
        {
          arenaId: mission.recommendedArenaId,
          maxSimUs: 1_500_000,
        }
      );

      expect(
        res.errorMessage,
        `Challenge scaffold ${mission.title} had syntax/runtime error: ${res.errorMessage}`
      ).toBeNull();
      expect(
        verification.allPassed,
        `Challenge scaffold ${mission.title} falsely passed before student wrote code!`
      ).toBe(false);
    }
  });
});
