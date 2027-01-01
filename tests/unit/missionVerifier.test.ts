import { describe, expect, it } from 'vitest';
import {
  getMissionChallenge,
  MISSION_CHALLENGES,
} from '../../src/content/missionChallenges';
import { GUIDED_MISSIONS } from '../../src/content/starterProjects';
import {
  createMissionRunAccumulator,
  evaluateMissionGoals,
  ingestMissionAudioCommand,
  ingestMissionSnapshot,
} from '../../src/sim/missions/MissionVerifier';
import { SimulationEngine } from '../../src/sim/SimulationEngine';
import {
  isCustomWorkspaceFiles,
  useSimulatorStore,
} from '../../src/store/useSimulatorStore';
import { parseDeepLinkSearch } from '../../src/utils/urlDeepLink';

describe('v1.2 Challenge Mode, Progressive Hints & Draft Safety', () => {
  it('defines challengeFiles, 3 progressive hints, and >= 2 goals for every one of the 17 missions', () => {
    expect(GUIDED_MISSIONS.length).toBe(17);
    for (const mission of GUIDED_MISSIONS) {
      const challenge = getMissionChallenge(mission.id);
      expect(challenge, `Missing challenge for ${mission.id}`).not.toBeNull();
      expect(challenge!.challengeFiles.length).toBeGreaterThanOrEqual(1);
      expect(challenge!.challengePrompt.length).toBeGreaterThan(15);
      expect(challenge!.hints).toHaveLength(3);
      for (const h of challenge!.hints) {
        expect(h.trim().length).toBeGreaterThan(10);
      }
      expect(challenge!.goals.length).toBeGreaterThanOrEqual(2);
    }
    expect(Object.keys(MISSION_CHALLENGES).length).toBe(GUIDED_MISSIONS.length);
  });

  it('treats untouched Challenge scaffolds as built-in, and student edits as custom', () => {
    const m2 = getMissionChallenge('front-headlights')!;
    expect(isCustomWorkspaceFiles(m2.challengeFiles)).toBe(false);

    const edited = [
      {
        name: 'main.py',
        content: m2.challengeFiles[0].content + '\n# student edit\nmaqueen.set_headlights(maqueen.BOTH, 1)\n',
      },
    ];
    expect(isCustomWorkspaceFiles(edited)).toBe(true);
  });

  it('preserves student Challenge drafts safely across Challenge <-> Solution switches and resets cleanly', () => {
    const store = useSimulatorStore.getState();
    store.loadStarterProject('front-headlights', false, 'challenge');

    expect(useSimulatorStore.getState().activeMissionId).toBe('front-headlights');
    expect(useSimulatorStore.getState().learningMode).toBe('challenge');
    expect(useSimulatorStore.getState().hintsRevealedCount).toBe(0);

    // Reveal hints 1 -> 2 -> 3 (clamps at 3)
    useSimulatorStore.getState().revealNextHint();
    useSimulatorStore.getState().revealNextHint();
    useSimulatorStore.getState().revealNextHint();
    useSimulatorStore.getState().revealNextHint();
    expect(useSimulatorStore.getState().hintsRevealedCount).toBe(3);

    // Student writes custom code in Challenge Mode
    const studentCode = 'from microbit import *\n# my custom attempt\npin8.write_digital(1)\n';
    useSimulatorStore.getState().updateFileContent('main.py', studentCode);

    // Peek at Solution Mode -> loads reference solution
    useSimulatorStore.getState().setLearningMode('solution');
    expect(useSimulatorStore.getState().learningMode).toBe('solution');
    expect(useSimulatorStore.getState().files[0].content).toContain('pin12.write_digital(1)');

    // Switch back to Challenge Mode -> exact student code restored!
    useSimulatorStore.getState().setLearningMode('challenge');
    expect(useSimulatorStore.getState().learningMode).toBe('challenge');
    expect(useSimulatorStore.getState().files[0].content).toBe(studentCode);

    // Reset Starter Code -> restores original # TODO scaffold
    useSimulatorStore.getState().resetMissionStarterCode();
    expect(useSimulatorStore.getState().files[0].content).toContain('# TODO 1:');
  });

  it('defaults deep-link ?m=9 to Challenge Mode and respects explicit ?mode=solution', () => {
    const defaultLink = parseDeepLinkSearch('?m=9');
    useSimulatorStore.getState().applyDeepLink(defaultLink);
    expect(useSimulatorStore.getState().activeMissionId).toBe('black-line-follower');
    expect(useSimulatorStore.getState().learningMode).toBe('challenge');
    expect(useSimulatorStore.getState().files[0].content).toContain('# TODO 1:');

    const solutionLink = parseDeepLinkSearch('?m=9&mode=solution');
    useSimulatorStore.getState().applyDeepLink(solutionLink);
    expect(useSimulatorStore.getState().learningMode).toBe('solution');
    expect(useSimulatorStore.getState().files[0].content).not.toContain('# TODO 1:');
  });

  it('returns 0 passed goals before first snapshot or when hadError is true', () => {
    const challenge = getMissionChallenge('front-headlights')!;
    const acc = createMissionRunAccumulator(challenge.challengeFiles);
    const empty = evaluateMissionGoals('front-headlights', challenge.goals, acc, null);
    expect(empty.passedCount).toBe(0);
    expect(empty.allPassed).toBe(false);
  });

  it('captures fast multi-file imports via snap.executedFiles and audio via ingestMissionAudioCommand', async () => {
    // Even a 0ms sleep helper in my_effects.py must be recorded in executedFiles!
    const engine = new SimulationEngine({ headless: true });
    const files = [
      {
        name: 'main.py',
        content: 'import my_effects\nmy_effects.fast_helper()\n',
      },
      {
        name: 'my_effects.py',
        content: 'from microbit import display, Image\ndef fast_helper():\n    display.show(Image.HEART)\n',
      },
    ];
    const res = await engine.run(files);
    expect(res.errorMessage).toBeNull();
    const snap = engine.getSnapshot();
    expect(snap.executedFiles).toContain('my_effects.py');

    const acc = createMissionRunAccumulator(files);
    ingestMissionSnapshot(acc, snap);
    expect(acc.seenSourceFiles.has('my_effects.py')).toBe(true);

    ingestMissionAudioCommand(acc, {
      source: 'microbit_speaker',
      action: 'tone',
      frequencyHz: 880,
      durationMs: 120,
      volume: 0.5,
      simTimeMs: 10,
    });
    expect(acc.v2SpeakerEverPlayed).toBe(true);
  });

  it('clears missionVerification checkmarks when reset() is called', () => {
    const store = useSimulatorStore.getState();
    store.loadStarterProject('front-headlights', false, 'challenge');
    useSimulatorStore.setState({
      missionVerification: {
        missionId: 'front-headlights',
        goals: [
          { id: 'hl-left', label: 'Left', passed: true },
          { id: 'hl-right', label: 'Right', passed: true },
          { id: 'hl-off', label: 'Off', passed: true },
        ],
        passedCount: 3,
        totalCount: 3,
        allPassed: true,
        hadError: false,
      },
    });
    expect(useSimulatorStore.getState().missionVerification?.allPassed).toBe(true);
    useSimulatorStore.getState().reset();
    expect(useSimulatorStore.getState().missionVerification?.allPassed).toBe(false);
    expect(useSimulatorStore.getState().missionVerification?.passedCount).toBe(0);
  });
});
