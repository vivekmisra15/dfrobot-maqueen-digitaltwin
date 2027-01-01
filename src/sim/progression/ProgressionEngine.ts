import type { LearningMode } from '../../utils/urlDeepLink';

export interface MissionCompletionRecord {
  completedAt: number;
  bestMode: LearningMode;
  fewestHints: number;
  passedRealistic: boolean;
}

export interface ProgressionData {
  activeDays: string[]; // Local YYYY-MM-DD sorted unique strings
  totalRuns: number;
}

export interface SkillTrackDefinition {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  accent: 'sky' | 'violet' | 'emerald' | 'amber' | 'rose';
  missionIds: string[];
}

export interface SkillTrackSummary {
  track: SkillTrackDefinition;
  completedCount: number;
  totalCount: number;
  earnedStars: number;
  maxStars: number;
  isComplete: boolean;
}

export interface StreakSummary {
  currentDailyStreak: number;
  longestDailyStreak: number;
  currentWeeklyStreak: number;
  longestWeeklyStreak: number;
  activeToday: boolean;
  restDaysUsedThisWeek: number;
  restDaysAllowedPerWeek: number;
  totalActiveDays: number;
}

export interface MilestoneBadge {
  id: string;
  title: string;
  description: string;
  category: 'milestone' | 'mastery' | 'consistency';
  earned: boolean;
}

export interface BuilderRankInfo {
  title: string;
  level: number;
  xp: number;
  nextRankTitle: string | null;
  nextRankXp: number | null;
  progressPercent: number;
}

export interface HeatmapCell {
  dateKey: string;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface HeatmapWeekColumn {
  weekStartKey: string;
  monthLabel: string | null;
  days: HeatmapCell[]; // length 7: Mon..Sun
}

export interface ProgressExportBundle {
  schemaVersion: 1;
  exportedAt: string;
  completedMissions: Record<string, MissionCompletionRecord>;
  progression: ProgressionData;
}

export const REST_DAYS_ALLOWED_PER_WEEK = 2;
export const MAX_TOTAL_STARS = 17 * 3; // 51 stars across all 17 missions

/**
 * Five progressive Skill Tracks organizing all 17 Guided Missions from
 * micro:bit foundations up to full autonomous robotics.
 */
export const SKILL_TRACKS: SkillTrackDefinition[] = [
  {
    id: 'track-foundations',
    number: 1,
    title: 'micro:bit & Python Foundations',
    subtitle: 'Display, buttons, speaker, modular libraries & safe loops',
    accent: 'sky',
    missionIds: ['microbit-buttons-music', 'custom-library-demo', 'infinite-loop-safety'],
  },
  {
    id: 'track-outputs',
    number: 2,
    title: 'Lights, Sound & Servos',
    subtitle: 'Headlights (P8/P12), 4× RGB (P15), P0 buzzer & Servo S1',
    accent: 'violet',
    missionIds: [
      'front-headlights',
      'rgb-underglow-lights',
      'buzzer-and-speaker',
      'servo-sweep',
      'maqueen-hardware-showcase',
    ],
  },
  {
    id: 'track-motors',
    number: 3,
    title: 'Motors & Kinematics',
    subtitle: 'Differential drive, raw I2C 0x10 bytes & square patterns',
    accent: 'emerald',
    missionIds: ['motors-forward-backward', 'raw-i2c-motors', 'square-drive-pattern'],
  },
  {
    id: 'track-sensors',
    number: 4,
    title: 'Smart Sensors & IR Remote',
    subtitle: 'Line reflectance (P13/P14), HC-SR04 braking & NEC IR (P16)',
    accent: 'amber',
    missionIds: ['read-line-sensors', 'measure-ultrasonic', 'ir-remote-control'],
  },
  {
    id: 'track-autonomy',
    number: 5,
    title: 'Autonomous Robotics',
    subtitle: 'Closed-loop line following, obstacle avoidance & maze navigation',
    accent: 'rose',
    missionIds: [
      'black-line-follower',
      'ultrasonic-obstacle-avoidance',
      'maze-wall-navigator',
    ],
  },
];

export const VALID_MISSION_IDS = new Set<string>(
  SKILL_TRACKS.flatMap((t) => t.missionIds)
);

const DRIVING_MISSION_IDS = new Set([
  'motors-forward-backward',
  'raw-i2c-motors',
  'square-drive-pattern',
  'read-line-sensors',
  'black-line-follower',
  'measure-ultrasonic',
  'ultrasonic-obstacle-avoidance',
  'maze-wall-navigator',
]);

// ---------------- DATE HELPERS (LOCAL CALENDAR, DST-SAFE) ----------------

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

/** Parse YYYY-MM-DD at local noon (12:00) to stay immune to DST 23h/25h transitions. */
function parseDateKeyNoon(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDaysToDateKey(key: string, deltaDays: number): string {
  const dt = parseDateKeyNoon(key);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function diffDaysBetweenKeys(laterKey: string, earlierKey: string): number {
  const ms = parseDateKeyNoon(laterKey).getTime() - parseDateKeyNoon(earlierKey).getTime();
  return Math.round(ms / 86_400_000);
}

/** Returns Monday YYYY-MM-DD for the calendar week (Mon–Sun) containing `key`. */
export function getWeekStartKey(key: string): string {
  const dt = parseDateKeyNoon(key);
  const dow = dt.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + offsetToMonday);
  return toLocalDateKey(dt);
}

export function normalizeActiveDays(days: string[]): string[] {
  const set = new Set<string>();
  for (const d of days) {
    if (typeof d === 'string' && isValidDateKey(d)) {
      set.add(d);
    }
  }
  return Array.from(set).sort();
}

export function recordActiveDay(
  progression: ProgressionData,
  todayKey: string = toLocalDateKey()
): ProgressionData {
  const days = normalizeActiveDays([...progression.activeDays, todayKey]);
  return {
    activeDays: days,
    totalRuns: Math.max(0, progression.totalRuns) + 1,
  };
}

// ---------------- 3-STAR MASTERY ----------------

/**
 * 1 Star: Completed in Solution Mode
 * 2 Stars: Completed in Challenge Mode (with 1–3 hints)
 * 3 Stars: Completed in Challenge Mode with 0 hints (Solo Master!)
 */
export function getMissionStars(record: MissionCompletionRecord | undefined): 0 | 1 | 2 | 3 {
  if (!record) return 0;
  if (record.bestMode !== 'challenge') return 1;
  return record.fewestHints === 0 ? 3 : 2;
}

export function getStarLabel(stars: 0 | 1 | 2 | 3): string {
  if (stars === 3) return 'Solo Master';
  if (stars === 2) return 'Challenge Builder';
  if (stars === 1) return 'Solution Explorer';
  return 'Not Started';
}

export function countCompletedMissions(
  completedMissions: Record<string, MissionCompletionRecord>
): number {
  let count = 0;
  for (const id of Object.keys(completedMissions)) {
    if (VALID_MISSION_IDS.has(id)) count += 1;
  }
  return count;
}

export function countTotalStars(
  completedMissions: Record<string, MissionCompletionRecord>
): number {
  let sum = 0;
  for (const [id, rec] of Object.entries(completedMissions)) {
    if (!VALID_MISSION_IDS.has(id)) continue;
    sum += getMissionStars(rec);
  }
  return sum;
}

// ---------------- SKILL TRACK SUMMARIES ----------------

export function computeSkillTrackSummaries(
  completedMissions: Record<string, MissionCompletionRecord>
): SkillTrackSummary[] {
  return SKILL_TRACKS.map((track) => {
    let completedCount = 0;
    let earnedStars = 0;
    for (const id of track.missionIds) {
      const rec = completedMissions[id];
      if (rec) {
        completedCount += 1;
        earnedStars += getMissionStars(rec);
      }
    }
    const totalCount = track.missionIds.length;
    return {
      track,
      completedCount,
      totalCount,
      earnedStars,
      maxStars: totalCount * 3,
      isComplete: completedCount === totalCount,
    };
  });
}

// ---------------- KIND STREAKS (2 AUTOMATIC REST DAYS / WEEK) ----------------

/**
 * Computes how long a daily streak ending at `anchorKey` runs backwards, allowing up to
 * 2 automatic rest days per Mon–Sun calendar week (and at most 2 consecutive rest days).
 * Counts active coding days so rest days protect momentum without inflating the count.
 * Also returns `earliestActiveKey` so callers know when the streak began.
 */
function measureStreakEndingAt(
  activeSet: Set<string>,
  anchorKey: string,
  initialRestUsedByWeek?: Map<string, number>
): { activeCount: number; earliestActiveKey: string } {
  if (!activeSet.has(anchorKey)) {
    return { activeCount: 0, earliestActiveKey: anchorKey };
  }

  let activeCount = 1;
  let earliestActiveKey = anchorKey;
  let cursor = anchorKey;
  let consecutiveGaps = 0;
  const restUsedByWeek = new Map<string, number>(initialRestUsedByWeek);

  while (true) {
    const prev = addDaysToDateKey(cursor, -1);
    if (activeSet.has(prev)) {
      activeCount += 1;
      earliestActiveKey = prev;
      consecutiveGaps = 0;
      cursor = prev;
      continue;
    }

    // Gap day: check both per-week rest allowance (2/week) and max 2 consecutive gap days
    consecutiveGaps += 1;
    if (consecutiveGaps > REST_DAYS_ALLOWED_PER_WEEK) {
      break;
    }
    const wk = getWeekStartKey(prev);
    const used = restUsedByWeek.get(wk) ?? 0;
    if (used >= REST_DAYS_ALLOWED_PER_WEEK) {
      break;
    }
    restUsedByWeek.set(wk, used + 1);
    cursor = prev;
  }

  return { activeCount, earliestActiveKey };
}

export function computeStreakSummary(
  activeDaysRaw: string[],
  todayKey: string = toLocalDateKey()
): StreakSummary {
  const activeDays = normalizeActiveDays(activeDaysRaw).filter((d) => d <= todayKey);
  const activeSet = new Set(activeDays);
  const activeToday = activeSet.has(todayKey);
  const currentWeekStart = getWeekStartKey(todayKey);

  // Current Daily Streak: alive if user coded today, yesterday, or 2 days ago (2-day grace!)
  let currentDailyStreak = 0;
  let currentStreakStartKey: string | null = null;
  if (activeDays.length > 0) {
    const latestActive = activeDays[activeDays.length - 1];
    const gapSinceLatest = diffDaysBetweenKeys(todayKey, latestActive);
    if (gapSinceLatest >= 0 && gapSinceLatest <= REST_DAYS_ALLOWED_PER_WEEK) {
      // Account for pending missed days between latestActive and todayKey in their Mon–Sun weeks
      // so coding today ALWAYS increases the streak monotonically by +1.
      let gapValid = true;
      const gapWeekCount = new Map<string, number>();
      for (let g = 1; g < gapSinceLatest; g++) {
        const missed = addDaysToDateKey(latestActive, g);
        const wk = getWeekStartKey(missed);
        const next = (gapWeekCount.get(wk) ?? 0) + 1;
        gapWeekCount.set(wk, next);
        if (next > REST_DAYS_ALLOWED_PER_WEEK) gapValid = false;
      }
      if (gapValid) {
        const measured = measureStreakEndingAt(activeSet, latestActive, gapWeekCount);
        currentDailyStreak = measured.activeCount;
        currentStreakStartKey = measured.earliestActiveKey;
      }
    }
  }

  // Rest days actually used in the current Mon–Sun week AFTER the active streak began
  // (never penalize a brand-new user starting on Friday for Mon–Thu before they started!)
  let restDaysUsedThisWeek = 0;
  if (currentDailyStreak > 0 && currentStreakStartKey) {
    let scan =
      currentStreakStartKey > currentWeekStart ? currentStreakStartKey : currentWeekStart;
    while (scan < todayKey) {
      if (!activeSet.has(scan)) restDaysUsedThisWeek += 1;
      scan = addDaysToDateKey(scan, 1);
    }
  }

  // Longest Daily Streak across all history
  let longestDailyStreak = 0;
  for (const day of activeDays) {
    const { activeCount } = measureStreakEndingAt(activeSet, day);
    if (activeCount > longestDailyStreak) longestDailyStreak = activeCount;
  }

  // Weekly Builder Streak (consecutive Mon–Sun weeks with >= 1 active day)
  const activeWeeks = Array.from(new Set(activeDays.map(getWeekStartKey))).sort();
  let longestWeeklyStreak = 0;
  let runWeeks = 0;
  for (let i = 0; i < activeWeeks.length; i++) {
    if (i === 0) {
      runWeeks = 1;
    } else {
      const diff = diffDaysBetweenKeys(activeWeeks[i], activeWeeks[i - 1]);
      runWeeks = diff === 7 ? runWeeks + 1 : 1;
    }
    if (runWeeks > longestWeeklyStreak) longestWeeklyStreak = runWeeks;
  }

  let currentWeeklyStreak = 0;
  if (activeWeeks.length > 0) {
    const lastWeekStart = activeWeeks[activeWeeks.length - 1];
    const prevWeekStart = addDaysToDateKey(currentWeekStart, -7);
    if (lastWeekStart === currentWeekStart || lastWeekStart === prevWeekStart) {
      currentWeeklyStreak = 1;
      for (let i = activeWeeks.length - 2; i >= 0; i--) {
        if (diffDaysBetweenKeys(activeWeeks[i + 1], activeWeeks[i]) === 7) {
          currentWeeklyStreak += 1;
        } else {
          break;
        }
      }
    }
  }

  return {
    currentDailyStreak,
    longestDailyStreak,
    currentWeeklyStreak,
    longestWeeklyStreak,
    activeToday,
    restDaysUsedThisWeek: Math.min(REST_DAYS_ALLOWED_PER_WEEK, restDaysUsedThisWeek),
    restDaysAllowedPerWeek: REST_DAYS_ALLOWED_PER_WEEK,
    totalActiveDays: activeDays.length,
  };
}

// ---------------- 12-WEEK ACTIVITY HEATMAP ----------------

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildActivityHeatmap(
  activeDaysRaw: string[],
  todayKey: string = toLocalDateKey(),
  weeks = 12
): HeatmapWeekColumn[] {
  const activeSet = new Set(normalizeActiveDays(activeDaysRaw));
  const currentWeekStart = getWeekStartKey(todayKey);
  const firstWeekStart = addDaysToDateKey(currentWeekStart, -(weeks - 1) * 7);

  const columns: HeatmapWeekColumn[] = [];
  let prevMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const weekStartKey = addDaysToDateKey(firstWeekStart, w * 7);
    const startDate = parseDateKeyNoon(weekStartKey);
    const m = startDate.getMonth();
    const monthLabel = m !== prevMonth ? MONTH_NAMES[m] : null;
    prevMonth = m;

    const days: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateKey = addDaysToDateKey(weekStartKey, d);
      days.push({
        dateKey,
        active: activeSet.has(dateKey),
        isToday: dateKey === todayKey,
        isFuture: dateKey > todayKey,
      });
    }
    columns.push({ weekStartKey, monthLabel, days });
  }

  return columns;
}

// ---------------- 10 MILESTONE BADGES & BUILDER RANK ----------------

export function evaluateMilestoneBadges(
  completedMissions: Record<string, MissionCompletionRecord>,
  progression: ProgressionData,
  streak: StreakSummary
): MilestoneBadge[] {
  const records = Object.entries(completedMissions).filter(([id]) => VALID_MISSION_IDS.has(id));
  const anyChallengeComplete = records.some(([, r]) => r.bestMode === 'challenge');
  const anyThreeStar = records.some(([, r]) => getMissionStars(r) === 3);
  const anyRealisticDriving = records.some(
    ([id, r]) => DRIVING_MISSION_IDS.has(id) && r.passedRealistic
  );

  return [
    {
      id: 'first-spark',
      title: 'First Spark',
      description: 'Run your first MicroPython program in the simulator.',
      category: 'milestone',
      earned: progression.totalRuns >= 1 || progression.activeDays.length >= 1,
    },
    {
      id: 'challenge-accepted',
      title: 'Challenge Accepted',
      description: 'Complete your first Guided Mission in Challenge Mode.',
      category: 'milestone',
      earned: anyChallengeComplete,
    },
    {
      id: 'solo-solver',
      title: 'Solo Solver',
      description: 'Earn ★★★ (Challenge Mode with 0 hints) on any mission.',
      category: 'mastery',
      earned: anyThreeStar,
    },
    {
      id: 'raw-metal-engineer',
      title: 'Raw Metal Engineer',
      description: 'Complete Mission 6 (Raw I2C 0x10 without maqueen.py) in Challenge Mode.',
      category: 'mastery',
      earned: completedMissions['raw-i2c-motors']?.bestMode === 'challenge',
    },
    {
      id: 'line-whisperer',
      title: 'Line Whisperer',
      description: 'Complete Mission 9 (Autonomous Line Follower) in Challenge Mode.',
      category: 'mastery',
      earned: completedMissions['black-line-follower']?.bestMode === 'challenge',
    },
    {
      id: 'maze-runner',
      title: 'Maze Runner',
      description: 'Navigate the Corridor Maze (Mission 14) to the goal ring with 0 wall hits.',
      category: 'mastery',
      earned: Boolean(completedMissions['maze-wall-navigator']),
    },
    {
      id: 'real-world-driver',
      title: 'Real-World Driver',
      description: 'Complete any driving or autonomous mission in Realistic Physics Mode.',
      category: 'mastery',
      earned: anyRealisticDriving,
    },
    {
      id: 'modular-coder',
      title: 'Modular Coder',
      description: 'Complete Mission 15 (Multi-File Custom Library) in Challenge Mode.',
      category: 'mastery',
      earned: completedMissions['custom-library-demo']?.bestMode === 'challenge',
    },
    {
      id: 'steady-builder',
      title: 'Steady Builder',
      description: 'Reach a 3-day coding streak or 2 consecutive active weeks.',
      category: 'consistency',
      earned: streak.longestDailyStreak >= 3 || streak.longestWeeklyStreak >= 2,
    },
    {
      id: 'maqueen-master',
      title: 'Maqueen Master',
      description: 'Complete all 17 Guided Missions!',
      category: 'milestone',
      earned: records.length >= 17,
    },
  ];
}

const RANK_TIERS: Array<{ level: number; title: string; minXp: number }> = [
  { level: 1, title: 'Apprentice', minXp: 0 },
  { level: 2, title: 'Circuit Tinkerer', minXp: 120 },
  { level: 3, title: 'Sensor Engineer', minXp: 350 },
  { level: 4, title: 'Autonomy Pilot', minXp: 700 },
  { level: 5, title: 'Robotics Architect', minXp: 1200 },
];

export function computeBuilderRank(
  completedMissions: Record<string, MissionCompletionRecord>,
  progression: ProgressionData,
  badges: MilestoneBadge[]
): BuilderRankInfo {
  const stars = countTotalStars(completedMissions);
  const earnedBadges = badges.filter((b) => b.earned).length;
  const xp = stars * 20 + earnedBadges * 40 + progression.activeDays.length * 15;

  let currentIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) currentIdx = i;
  }
  const current = RANK_TIERS[currentIdx];
  const next = RANK_TIERS[currentIdx + 1] ?? null;
  const progressPercent = next
    ? Math.max(
        0,
        Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
      )
    : 100;

  return {
    title: current.title,
    level: current.level,
    xp,
    nextRankTitle: next?.title ?? null,
    nextRankXp: next?.minXp ?? null,
    progressPercent,
  };
}

// ---------------- PORTABLE PROGRESS EXPORT & NON-DESTRUCTIVE MERGE IMPORT ----------------

export function buildProgressExportBundle(
  completedMissions: Record<string, MissionCompletionRecord>,
  progression: ProgressionData
): ProgressExportBundle {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    completedMissions,
    progression: {
      activeDays: normalizeActiveDays(progression.activeDays),
      totalRuns: Math.max(0, Math.floor(progression.totalRuns)),
    },
  };
}

function mergeCompletionRecord(
  a: MissionCompletionRecord | undefined,
  b: MissionCompletionRecord
): MissionCompletionRecord {
  if (!a) return { ...b };
  const bestMode: LearningMode =
    a.bestMode === 'challenge' || b.bestMode === 'challenge' ? 'challenge' : 'solution';
  let fewestHints: number;
  if (a.bestMode === 'challenge' && b.bestMode === 'challenge') {
    fewestHints = Math.min(a.fewestHints, b.fewestHints);
  } else if (a.bestMode === 'challenge') {
    fewestHints = a.fewestHints;
  } else if (b.bestMode === 'challenge') {
    fewestHints = b.fewestHints;
  } else {
    fewestHints = Math.min(a.fewestHints, b.fewestHints);
  }
  return {
    completedAt: Math.max(a.completedAt, b.completedAt),
    bestMode,
    fewestHints: Math.max(0, Math.min(3, fewestHints)),
    passedRealistic: a.passedRealistic || b.passedRealistic,
  };
}

/**
 * Validates an imported JSON object and merges it non-destructively with current progress
 * (always keeping higher stars, Challenge over Solution, and union of activeDays).
 */
export function sanitizeAndMergeProgressImport(
  raw: unknown,
  currentCompleted: Record<string, MissionCompletionRecord>,
  currentProgression: ProgressionData
): {
  completedMissions: Record<string, MissionCompletionRecord>;
  progression: ProgressionData;
  importedMissionsCount: number;
  importedDaysCount: number;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) return null;

  const mergedCompleted: Record<string, MissionCompletionRecord> = { ...currentCompleted };
  let importedMissionsCount = 0;

  if (obj.completedMissions && typeof obj.completedMissions === 'object') {
    for (const [missionId, val] of Object.entries(
      obj.completedMissions as Record<string, unknown>
    )) {
      if (!VALID_MISSION_IDS.has(missionId)) continue;
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      const mode: LearningMode = rec.bestMode === 'challenge' ? 'challenge' : 'solution';
      const fewestHints =
        typeof rec.fewestHints === 'number' && Number.isFinite(rec.fewestHints)
          ? Math.max(0, Math.min(3, Math.round(rec.fewestHints)))
          : mode === 'challenge'
          ? 3
          : 3;
      const completedAt =
        typeof rec.completedAt === 'number' && Number.isFinite(rec.completedAt)
          ? rec.completedAt
          : Date.now();
      const passedRealistic = rec.passedRealistic === true;

      mergedCompleted[missionId] = mergeCompletionRecord(mergedCompleted[missionId], {
        completedAt,
        bestMode: mode,
        fewestHints,
        passedRealistic,
      });
      importedMissionsCount += 1;
    }
  }

  let incomingDays: string[] = [];
  let incomingRuns = 0;
  if (obj.progression && typeof obj.progression === 'object') {
    const prog = obj.progression as Record<string, unknown>;
    if (Array.isArray(prog.activeDays)) {
      incomingDays = normalizeActiveDays(
        prog.activeDays.filter((x): x is string => typeof x === 'string')
      );
    }
    if (typeof prog.totalRuns === 'number' && Number.isFinite(prog.totalRuns)) {
      incomingRuns = Math.max(0, Math.floor(prog.totalRuns));
    }
  }

  const mergedDays = normalizeActiveDays([...currentProgression.activeDays, ...incomingDays]);
  const mergedRuns = Math.max(currentProgression.totalRuns, incomingRuns);

  return {
    completedMissions: mergedCompleted,
    progression: {
      activeDays: mergedDays,
      totalRuns: mergedRuns,
    },
    importedMissionsCount,
    importedDaysCount: incomingDays.length,
  };
}
