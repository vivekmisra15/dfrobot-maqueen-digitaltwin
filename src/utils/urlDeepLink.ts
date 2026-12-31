import { GUIDED_MISSIONS } from '../content/starterProjects';
import type { PhysicsMode } from '../sim/physics/CalibrationProfiles';
import { ARENA_PRESETS } from '../sim/world/presets';

export type Learn101Tab = 'microbit' | 'maqueen' | 'python';
export type LearningMode = 'challenge' | 'solution';

export interface ParsedDeepLink {
  missionId?: string;
  arenaId?: string;
  physicsMode?: PhysicsMode;
  mode?: LearningMode;
  learnTab?: Learn101Tab;
  openTour: boolean;
  autoRun: boolean;
  hasAction: boolean;
  warnings: string[];
}

function parseBoolParam(raw: string | null): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function resolveMissionParam(raw: string): string | undefined {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return undefined;

  // 1. Numeric shorthand: ?m=9 or ?mission=09 -> matches mission.number === 9
  if (/^\d{1,3}$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    const byNum = GUIDED_MISSIONS.find((m) => m.number === num);
    if (byNum) return byNum.id;
  }

  // 2. Canonical slug: ?mission=black-line-follower
  const byId = GUIDED_MISSIONS.find((m) => m.id.toLowerCase() === cleaned);
  if (byId) return byId.id;

  // 3. Number-prefixed slug convenience: ?mission=09-black-line-follower
  const prefixed = /^(\d{1,3})-(.+)$/.exec(cleaned);
  if (prefixed) {
    const slugPart = prefixed[2];
    const bySlug = GUIDED_MISSIONS.find((m) => m.id.toLowerCase() === slugPart);
    if (bySlug) return bySlug.id;
    const num = Number.parseInt(prefixed[1], 10);
    const byNum = GUIDED_MISSIONS.find((m) => m.number === num);
    if (byNum) return byNum.id;
  }

  return undefined;
}

function resolveArenaParam(raw: string): string | undefined {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return undefined;
  const match = ARENA_PRESETS.find((a) => a.id.toLowerCase() === cleaned);
  return match?.id;
}

function resolveLearnParam(raw: string): Learn101Tab | undefined {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'microbit' || cleaned === 'v2' || cleaned === 'brain') return 'microbit';
  if (cleaned === 'maqueen' || cleaned === 'robot' || cleaned === 'body') return 'maqueen';
  if (cleaned === 'python' || cleaned === 'micropython' || cleaned === 'cheatsheet') {
    return 'python';
  }
  return undefined;
}

/**
 * Parses URL query parameters into a validated, sanitized deep-link payload.
 * Pure function (no DOM globals) so it can be unit-tested deterministically.
 */
export function parseDeepLinkSearch(search: string): ParsedDeepLink {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const warnings: string[] = [];

  const rawMission = params.get('mission') ?? params.get('m');
  let missionId: string | undefined;
  if (rawMission !== null && rawMission.trim() !== '') {
    missionId = resolveMissionParam(rawMission);
    if (!missionId) {
      warnings.push(`Unknown mission parameter "${rawMission}" ignored.`);
    }
  }

  const rawArena = params.get('arena') ?? params.get('a');
  let arenaId: string | undefined;
  if (rawArena !== null && rawArena.trim() !== '') {
    arenaId = resolveArenaParam(rawArena);
    if (!arenaId) {
      warnings.push(`Unknown arena parameter "${rawArena}" ignored.`);
    }
  }

  const rawPhysics = params.get('physics') ?? params.get('p');
  let physicsMode: PhysicsMode | undefined;
  if (rawPhysics !== null && rawPhysics.trim() !== '') {
    const clean = rawPhysics.trim().toLowerCase();
    if (clean === 'ideal' || clean === 'realistic') {
      physicsMode = clean;
    } else {
      warnings.push(`Unknown physics parameter "${rawPhysics}" ignored.`);
    }
  }

  const rawMode = params.get('mode');
  let mode: LearningMode | undefined;
  if (rawMode !== null && rawMode.trim() !== '') {
    const clean = rawMode.trim().toLowerCase();
    if (clean === 'challenge' || clean === 'solution') {
      mode = clean;
    } else {
      warnings.push(`Unknown mode parameter "${rawMode}" ignored.`);
    }
  }

  const rawLearn = params.get('learn');
  let learnTab: Learn101Tab | undefined;
  if (rawLearn !== null && rawLearn.trim() !== '') {
    learnTab = resolveLearnParam(rawLearn);
    if (!learnTab) {
      warnings.push(`Unknown learn parameter "${rawLearn}" ignored.`);
    }
  }

  const openTour = parseBoolParam(params.get('tour'));
  const autoRun = parseBoolParam(params.get('autorun'));

  const hasAction = Boolean(
    missionId || arenaId || physicsMode || mode || learnTab || openTour || autoRun
  );

  return {
    missionId,
    arenaId,
    physicsMode,
    mode,
    learnTab,
    openTour,
    autoRun,
    hasAction,
    warnings,
  };
}

export interface BuildDeepLinkOptions {
  missionNumber?: number;
  missionId?: string;
  arenaId?: string;
  physicsMode?: PhysicsMode;
  mode?: LearningMode;
  learnTab?: Learn101Tab;
  tour?: boolean;
  autoRun?: boolean;
  /** When true (default), uses compact `?m=9` form for clean, low-density QR codes. */
  compact?: boolean;
}

/**
 * Builds a canonical, permanent deep-link URL suitable for sharing or printing as a QR code.
 */
export function buildDeepLinkUrl(baseUrl: string, options: BuildDeepLinkOptions): string {
  const url = new URL(baseUrl);
  // Strip any pre-existing query params/hash to keep shared links clean
  url.search = '';
  url.hash = '';

  const compact = options.compact !== false;

  if (options.missionNumber !== undefined && compact) {
    url.searchParams.set('m', String(options.missionNumber));
  } else if (options.missionId) {
    url.searchParams.set('mission', options.missionId);
  } else if (options.missionNumber !== undefined) {
    const found = GUIDED_MISSIONS.find((m) => m.number === options.missionNumber);
    if (found) {
      url.searchParams.set('mission', found.id);
    }
  }

  if (options.arenaId) {
    url.searchParams.set(compact ? 'a' : 'arena', options.arenaId);
  }
  if (options.physicsMode) {
    url.searchParams.set('physics', options.physicsMode);
  }
  if (options.mode) {
    url.searchParams.set('mode', options.mode);
  }
  if (options.learnTab) {
    url.searchParams.set('learn', options.learnTab);
  }
  if (options.tour) {
    url.searchParams.set('tour', '1');
  }
  if (options.autoRun) {
    url.searchParams.set('autorun', '1');
  }

  return url.toString();
}
