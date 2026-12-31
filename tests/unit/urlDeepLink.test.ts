import { describe, expect, it } from 'vitest';
import {
  LIVE_PREVIEW_SNIPPET,
  MAQUEEN_101_HOTSPOTS,
  MICROBIT_101_HOTSPOTS,
} from '../../src/content/learn101Content';
import { GUIDED_MISSIONS } from '../../src/content/starterProjects';
import { isCustomWorkspaceFiles } from '../../src/store/useSimulatorStore';
import { buildDeepLinkUrl, parseDeepLinkSearch } from '../../src/utils/urlDeepLink';

describe('v1.1 Deep-Link URL Contract & Draft Protection', () => {
  it('returns empty action with zero warnings for blank search string', () => {
    const parsed = parseDeepLinkSearch('');
    expect(parsed.hasAction).toBe(false);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.openTour).toBe(false);
    expect(parsed.autoRun).toBe(false);
  });

  it('resolves compact numeric, padded numeric, canonical slug, and prefixed mission params', () => {
    expect(parseDeepLinkSearch('?m=9').missionId).toBe('black-line-follower');
    expect(parseDeepLinkSearch('?mission=09').missionId).toBe('black-line-follower');
    expect(parseDeepLinkSearch('?mission=black-line-follower').missionId).toBe(
      'black-line-follower'
    );
    expect(parseDeepLinkSearch('?mission=09-black-line-follower').missionId).toBe(
      'black-line-follower'
    );
    expect(parseDeepLinkSearch('?m=1').missionId).toBe('microbit-buttons-music');
    expect(parseDeepLinkSearch('?m=14').missionId).toBe('maze-wall-navigator');
  });

  it('parses arena, physics, mode, learn, tour, and autorun parameters together', () => {
    const parsed = parseDeepLinkSearch(
      '?m=11&a=obstacle-course&physics=realistic&mode=challenge&learn=maqueen&tour=1&autorun=true'
    );
    expect(parsed.hasAction).toBe(true);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.missionId).toBe('ultrasonic-obstacle-avoidance');
    expect(parsed.arenaId).toBe('obstacle-course');
    expect(parsed.physicsMode).toBe('realistic');
    expect(parsed.mode).toBe('challenge');
    expect(parsed.learnTab).toBe('maqueen');
    expect(parsed.openTour).toBe(true);
    expect(parsed.autoRun).toBe(true);
  });

  it('supports friendly aliases for learn= tabs', () => {
    expect(parseDeepLinkSearch('?learn=microbit').learnTab).toBe('microbit');
    expect(parseDeepLinkSearch('?learn=v2').learnTab).toBe('microbit');
    expect(parseDeepLinkSearch('?learn=robot').learnTab).toBe('maqueen');
    expect(parseDeepLinkSearch('?learn=micropython').learnTab).toBe('python');
  });

  it('sanitizes invalid parameters into warnings without throwing', () => {
    const parsed = parseDeepLinkSearch(
      '?mission=does-not-exist&arena=mars&physics=quantum&mode=expert&learn=c++'
    );
    expect(parsed.missionId).toBeUndefined();
    expect(parsed.arenaId).toBeUndefined();
    expect(parsed.physicsMode).toBeUndefined();
    expect(parsed.mode).toBeUndefined();
    expect(parsed.learnTab).toBeUndefined();
    expect(parsed.hasAction).toBe(false);
    expect(parsed.warnings.length).toBe(5);
  });

  it('builds compact QR URLs and round-trips cleanly while stripping stale query params', () => {
    const compactUrl = buildDeepLinkUrl(
      'https://vivekmisra15.github.io/dfrobot-maqueen-digitaltwin/?stale=1#old',
      { missionNumber: 9, compact: true }
    );
    expect(compactUrl).toBe('https://vivekmisra15.github.io/dfrobot-maqueen-digitaltwin/?m=9');
    expect(parseDeepLinkSearch(new URL(compactUrl).search).missionId).toBe('black-line-follower');

    const verboseUrl = buildDeepLinkUrl('https://sim.example.com/', {
      missionId: 'maze-wall-navigator',
      arenaId: 'maze',
      physicsMode: 'realistic',
      mode: 'challenge',
      compact: false,
    });
    const roundTripped = parseDeepLinkSearch(new URL(verboseUrl).search);
    expect(roundTripped.missionId).toBe('maze-wall-navigator');
    expect(roundTripped.arenaId).toBe('maze');
    expect(roundTripped.physicsMode).toBe('realistic');
    expect(roundTripped.mode).toBe('challenge');
  });

  it('distinguishes built-in missions/snippets from custom student edits for auto-backup safety', () => {
    // Built-in mission -> NOT custom
    expect(isCustomWorkspaceFiles(GUIDED_MISSIONS[0].files)).toBe(false);
    // Built-in Learn 101 & Preview snippets -> NOT custom
    expect(
      isCustomWorkspaceFiles([{ name: 'main.py', content: LIVE_PREVIEW_SNIPPET.code }])
    ).toBe(false);
    expect(
      isCustomWorkspaceFiles([{ name: 'main.py', content: MICROBIT_101_HOTSPOTS[0].snippetCode }])
    ).toBe(false);
    expect(
      isCustomWorkspaceFiles([{ name: 'main.py', content: MAQUEEN_101_HOTSPOTS[0].snippetCode }])
    ).toBe(false);

    // Genuine student code -> IS custom (must trigger auto-backup!)
    expect(
      isCustomWorkspaceFiles([
        { name: 'main.py', content: 'from microbit import *\ndisplay.show(Image.DUCK)\n' },
      ])
    ).toBe(true);
    expect(
      isCustomWorkspaceFiles([
        ...GUIDED_MISSIONS[0].files,
        { name: 'my_helpers.py', content: 'def spin(): pass\n' },
      ])
    ).toBe(true);
  });
});
