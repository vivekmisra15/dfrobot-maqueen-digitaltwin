import {
  Award,
  Calendar,
  CheckCircle2,
  Download,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GUIDED_MISSIONS } from '../../content/starterProjects';
import {
  MAX_TOTAL_STARS,
  buildActivityHeatmap,
  buildProgressExportBundle,
  computeBuilderRank,
  computeSkillTrackSummaries,
  computeStreakSummary,
  countCompletedMissions,
  countTotalStars,
  evaluateMilestoneBadges,
  getMissionStars,
  getStarLabel,
} from '../../sim/progression/ProgressionEngine';
import { useSimulatorStore } from '../../store/useSimulatorStore';

type ProgressTab = 'tracks' | 'streaks' | 'badges';

const TRACK_ACCENT_STYLES: Record<
  'sky' | 'violet' | 'emerald' | 'amber' | 'rose',
  { bar: string; badge: string; border: string }
> = {
  sky: {
    bar: 'bg-sky-500',
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    border: 'border-sky-500/30',
  },
  violet: {
    bar: 'bg-violet-500',
    badge: 'border-violet-500/40 bg-violet-500/15 text-violet-300',
    border: 'border-violet-500/30',
  },
  emerald: {
    bar: 'bg-emerald-500',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    border: 'border-emerald-500/30',
  },
  amber: {
    bar: 'bg-amber-500',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    border: 'border-amber-500/30',
  },
  rose: {
    bar: 'bg-rose-500',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    border: 'border-rose-500/30',
  },
};

const DAY_ROW_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

function StarRow({ stars }: { stars: 0 | 1 | 2 | 3 }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={`${stars}/3 stars — ${getStarLabel(stars)}`}
      aria-label={`${stars} of 3 stars (${getStarLabel(stars)})`}
    >
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={`h-3 w-3 ${
            n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
          }`}
        />
      ))}
    </span>
  );
}

export function ProgressModal({
  onClose,
  onNotify,
  onMissionLoaded,
}: {
  onClose: () => void;
  onNotify?: (text: string, tone?: 'ok' | 'error') => void;
  onMissionLoaded?: (missionId: string) => void;
}) {
  const completedMissions = useSimulatorStore((s) => s.completedMissions);
  const progression = useSimulatorStore((s) => s.progression);
  const loadStarterProject = useSimulatorStore((s) => s.loadStarterProject);
  const importProgressData = useSimulatorStore((s) => s.importProgressData);
  const resetAllProgress = useSimulatorStore((s) => s.resetAllProgress);

  const [tab, setTab] = useState<ProgressTab>('tracks');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<{ dateKey: string; active: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const missionsById = useMemo(
    () => new Map(GUIDED_MISSIONS.map((m) => [m.id, m])),
    []
  );
  const totalStars = useMemo(() => countTotalStars(completedMissions), [completedMissions]);
  const completedCount = useMemo(
    () => countCompletedMissions(completedMissions),
    [completedMissions]
  );
  const trackSummaries = useMemo(
    () => computeSkillTrackSummaries(completedMissions),
    [completedMissions]
  );
  const streak = useMemo(
    () => computeStreakSummary(progression.activeDays),
    [progression.activeDays]
  );
  const badges = useMemo(
    () => evaluateMilestoneBadges(completedMissions, progression, streak),
    [completedMissions, progression, streak]
  );
  const earnedBadgesCount = badges.filter((b) => b.earned).length;
  const rank = useMemo(
    () => computeBuilderRank(completedMissions, progression, badges),
    [completedMissions, progression, badges]
  );
  const heatmapWeeks = useMemo(
    () => buildActivityHeatmap(progression.activeDays),
    [progression.activeDays]
  );

  const handleLaunchMission = (missionId: string) => {
    loadStarterProject(missionId, false, 'challenge');
    onMissionLoaded?.(missionId);
    onClose();
  };

  const handleExportProgress = () => {
    const bundle = buildProgressExportBundle(completedMissions, progression);
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'maqueen-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(
      `Exported maqueen-progress.json (${completedCount} missions, ${progression.activeDays.length} active days).`,
      'ok'
    );
  };

  const handleImportFile = async (file: File) => {
    if (file.size > 1_000_000) {
      onNotify?.('Selected file is too large — please choose a maqueen-progress.json backup.', 'error');
      return;
    }
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const res = await importProgressData(parsed);
      if (!res.ok) {
        onNotify?.(res.message, 'error');
      } else {
        onNotify?.(res.message, 'ok');
      }
    } catch {
      onNotify?.('Could not read JSON file — please choose a valid maqueen-progress.json backup.', 'error');
    }
  };

  const handleResetProgress = async () => {
    setConfirmingReset(false);
    await resetAllProgress();
    onNotify?.('Progress, stars, badges, and coding streak have been reset.', 'ok');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Builder Progress and Streaks"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header with Builder Rank & Summary Pills */}
        <div className="shrink-0 border-b border-slate-800 px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="btn-on-solid flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white shadow-xs">
                <Trophy className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-100">Builder Progress &amp; Streaks</h2>
                  <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                    Lv.{rank.level} · {rank.title}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  100% local in your browser — earn up to 3★ per mission, build kind streaks, and back up anytime.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Progress dialog"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Compact Stat Strip */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Mastery Stars
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-amber-400">
                <Star className="h-3.5 w-3.5 fill-amber-400" />
                <span>
                  {totalStars} / {MAX_TOTAL_STARS}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Daily Streak
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                <Flame className="h-3.5 w-3.5" />
                <span>
                  {streak.currentDailyStreak}d{' '}
                  <span className="text-[11px] font-normal text-slate-400">
                    (best {streak.longestDailyStreak}d)
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Missions Done
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-sky-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {completedCount} / {GUIDED_MISSIONS.length}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Badges Earned
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-violet-400">
                <Award className="h-3.5 w-3.5" />
                <span>
                  {earnedBadgesCount} / {badges.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex shrink-0 items-center gap-1 border-b border-slate-800 bg-slate-950/60 px-4 py-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('tracks')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
              tab === 'tracks'
                ? 'btn-on-solid bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Skill Tracks (5)
          </button>

          <button
            type="button"
            onClick={() => setTab('streaks')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
              tab === 'streaks'
                ? 'btn-on-solid bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Streaks &amp; Activity
          </button>

          <button
            type="button"
            onClick={() => setTab('badges')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
              tab === 'badges'
                ? 'btn-on-solid bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Badges &amp; Backup ({earnedBadgesCount}/{badges.length})
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 text-xs">
          {/* TAB 1: SKILL TRACKS */}
          {tab === 'tracks' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-300">
                <span>
                  <strong className="text-slate-100">How Stars Work:</strong>{' '}
                  <span className="text-amber-400">★☆☆</span> Solution Mode ·{' '}
                  <span className="text-amber-400">★★☆</span> Challenge Mode (with hints) ·{' '}
                  <span className="text-amber-400">★★★</span> Challenge Mode (0 hints — Solo Master!)
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Shield className="h-3 w-3" /> = Realistic Physics passed
                </span>
              </div>

              {trackSummaries.map((summary) => {
                const accent = TRACK_ACCENT_STYLES[summary.track.accent];
                const pct =
                  summary.maxStars > 0
                    ? Math.round((summary.earnedStars / summary.maxStars) * 100)
                    : 0;
                return (
                  <div
                    key={summary.track.id}
                    className={`rounded-xl border bg-slate-950/55 p-3 ${
                      summary.isComplete ? 'border-emerald-500/40' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${accent.badge}`}
                        >
                          Track {summary.track.number}
                        </span>
                        <div>
                          <h3 className="text-xs font-bold text-slate-100">
                            {summary.track.title}
                          </h3>
                          <p className="text-[11px] text-slate-400">{summary.track.subtitle}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {summary.isComplete && (
                          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Track Complete
                          </span>
                        )}
                        <span className="font-mono text-[11px] font-semibold text-slate-300">
                          {summary.completedCount}/{summary.totalCount} · ★ {summary.earnedStars}/
                          {summary.maxStars}
                        </span>
                      </div>
                    </div>

                    {/* Track Progress Bar */}
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Missions inside Track */}
                    <div className="mt-2.5 divide-y divide-slate-800/70 rounded-lg border border-slate-800/80 bg-slate-900/70">
                      {summary.track.missionIds.map((mId) => {
                        const mission = missionsById.get(mId);
                        if (!mission) return null;
                        const rec = completedMissions[mId];
                        const stars = getMissionStars(rec);
                        return (
                          <div
                            key={mId}
                            className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                                M{mission.number}
                              </span>
                              <span className="truncate font-medium text-slate-200">
                                {mission.title.replace(/^\d+\.\s*/, '')}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5">
                              {rec?.passedRealistic && (
                                <span
                                  title="Passed in Realistic Physics Mode"
                                  className="inline-flex items-center gap-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
                                >
                                  <Shield className="h-2.5 w-2.5" />
                                  Real
                                </span>
                              )}
                              <StarRow stars={stars} />
                              <button
                                type="button"
                                onClick={() => handleLaunchMission(mission.id)}
                                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                                  stars === 0
                                    ? 'btn-on-solid bg-sky-600 text-white hover:opacity-90'
                                    : 'border border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                                }`}
                              >
                                <Play className="h-2.5 w-2.5" />
                                {stars === 0 ? 'Start' : stars < 3 ? 'Try 3★' : 'Replay'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: STREAKS & 12-WEEK HEATMAP */}
          {tab === 'streaks' && (
            <div className="space-y-4">
              {/* Kind Streak Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Kind Daily Streak
                    </span>
                    <Flame className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">
                    {streak.currentDailyStreak}{' '}
                    <span className="text-xs font-medium text-slate-400">
                      {streak.currentDailyStreak === 1 ? 'active day' : 'active days'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Best: <strong className="text-slate-200">{streak.longestDailyStreak}d</strong> ·{' '}
                    {streak.activeToday ? (
                      <span className="font-semibold text-emerald-400">Active today ✓</span>
                    ) : (
                      <span>Run any program to log today</span>
                    )}
                  </div>
                  <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-[10px] leading-relaxed text-slate-400">
                    <strong className="text-slate-200">
                      {streak.restDaysAllowedPerWeek} automatic rest days/week
                    </strong>{' '}
                    (Mon–Sun) built in. Used this week: {streak.restDaysUsedThisWeek}/
                    {streak.restDaysAllowedPerWeek}.
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">
                      Weekly Builder Streak
                    </span>
                    <Calendar className="h-4 w-4 text-sky-400" />
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-100">
                    {streak.currentWeeklyStreak}{' '}
                    <span className="text-xs font-medium text-slate-400">
                      {streak.currentWeeklyStreak === 1 ? 'week' : 'weeks'}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Best:{' '}
                    <strong className="text-slate-200">{streak.longestWeeklyStreak}w</strong> ·
                    Total active days:{' '}
                    <strong className="text-slate-200">{streak.totalActiveDays}</strong>
                  </div>
                  <div className="mt-2 rounded-md border border-slate-800 bg-slate-900 px-2 py-1.5 text-[10px] leading-relaxed text-slate-400">
                    Designed for weekend and robotics-club schedules — run any MicroPython script at
                    least once per week to keep building.
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300">Builder Rank</span>
                    <Trophy className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-100">
                    Lv.{rank.level} · {rank.title}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    <strong className="text-slate-200">{rank.xp} XP</strong> ·{' '}
                    {progression.totalRuns} total script{' '}
                    {progression.totalRuns === 1 ? 'run' : 'runs'}
                  </div>
                  <div className="mt-2">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${rank.progressPercent}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {rank.nextRankTitle && rank.nextRankXp !== null
                        ? `${Math.max(0, rank.nextRankXp - rank.xp)} XP to ${rank.nextRankTitle}`
                        : 'Maximum rank reached — Robotics Architect!'}
                    </div>
                  </div>
                </div>
              </div>

              {/* 12-Week Activity Heatmap */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-100">
                      12-Week Coding Activity
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Every day you run MicroPython code lights up a square.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs border border-slate-700 bg-slate-800" />
                      Rest / Idle
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                      Active Coding Day
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs border border-sky-400 bg-slate-800" />
                      Today
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <div className="inline-flex items-start gap-2">
                    {/* Day-of-week column */}
                    <div className="flex flex-col gap-1 pt-5 text-[10px] font-medium text-slate-400">
                      {DAY_ROW_LABELS.map((lbl, idx) => (
                        <div key={idx} className="flex h-4 items-center leading-none">
                          {lbl}
                        </div>
                      ))}
                    </div>

                    {/* 12 Week Columns */}
                    <div className="flex gap-1.5">
                      {heatmapWeeks.map((col) => (
                        <div key={col.weekStartKey} className="flex flex-col gap-1">
                          <div className="h-4 text-[10px] font-medium text-slate-400">
                            {col.monthLabel ?? ''}
                          </div>
                          {col.days.map((cell) => {
                            const bgClass = cell.isFuture
                              ? 'bg-slate-900/40 border-slate-800/40 opacity-40'
                              : cell.active
                              ? 'bg-emerald-500 border-emerald-400'
                              : 'bg-slate-800/80 border-slate-700/70';
                            const ringClass = cell.isToday ? 'ring-2 ring-sky-400' : '';
                            return (
                              <button
                                key={cell.dateKey}
                                type="button"
                                onMouseEnter={() =>
                                  setHoveredCell({ dateKey: cell.dateKey, active: cell.active })
                                }
                                onMouseLeave={() => setHoveredCell(null)}
                                title={`${cell.dateKey}: ${
                                  cell.isFuture
                                    ? 'Upcoming'
                                    : cell.active
                                    ? 'Active coding day'
                                    : 'Rest / No runs'
                                }`}
                                aria-label={`${cell.dateKey}: ${
                                  cell.active ? 'Active coding day' : 'No runs'
                                }`}
                                className={`h-4 w-4 rounded-xs border transition ${bgClass} ${ringClass}`}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 h-4 text-[11px] text-slate-400">
                  {hoveredCell ? (
                    <span>
                      <strong className="font-mono text-slate-200">{hoveredCell.dateKey}</strong> —{' '}
                      {hoveredCell.active ? (
                        <span className="font-semibold text-emerald-400">
                          Active coding day ✓
                        </span>
                      ) : (
                        <span>Rest / no runs logged</span>
                      )}
                    </span>
                  ) : (
                    <span>Hover any square to inspect that day&apos;s activity.</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: BADGES & PORTABLE JSON BACKUP */}
          {tab === 'badges' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {badges.map((badge) => (
                  <div
                    key={badge.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                      badge.earned
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-800 bg-slate-950/60 opacity-75'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        badge.earned
                          ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-500'
                      }`}
                    >
                      {badge.earned ? (
                        <Award className="h-4.5 w-4.5" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xs font-bold text-slate-100">{badge.title}</h3>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                            badge.earned
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {badge.earned ? 'Earned' : badge.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                        {badge.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Portable JSON Backup & Reset */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                <h3 className="text-xs font-bold text-slate-100">
                  Portable Local Backup (No Account Needed)
                </h3>
                <p className="mt-1 text-[11px] text-slate-400">
                  All stars, streaks, and badges stay private on this device. Switching from a
                  school laptop to a home computer? Export your progress as a tiny{' '}
                  <code className="font-mono text-slate-200">.json</code> file and merge it
                  non-destructively on the other browser.
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportProgress}
                      className="btn-on-solid flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export Progress (.json)
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                      <Upload className="h-3.5 w-3.5 text-emerald-400" />
                      Import &amp; Merge (.json)
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleImportFile(file);
                          e.target.value = '';
                        }
                      }}
                    />
                  </div>

                  <div>
                    {confirmingReset ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium text-rose-400">
                          Clear all stars &amp; streaks?
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleResetProgress()}
                          className="btn-on-solid rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingReset(false)}
                          className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(true)}
                        className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset Progress
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Compact Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/90 px-4 py-2.5 text-[11px] text-slate-400">
          <span>
            Rank: <strong className="text-slate-200">{rank.title}</strong> ({rank.xp} XP)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
