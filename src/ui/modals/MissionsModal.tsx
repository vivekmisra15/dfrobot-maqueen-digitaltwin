import {
  BookOpen,
  Check,
  Cpu,
  Eye,
  Link2,
  Play,
  Shield,
  Sparkles,
  Star,
  Target,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GUIDED_MISSIONS,
  type MissionCategory,
  type StarterProject,
} from '../../content/starterProjects';
import {
  MAX_TOTAL_STARS,
  countCompletedMissions,
  countTotalStars,
  getMissionStars,
  getStarLabel,
} from '../../sim/progression/ProgressionEngine';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { buildDeepLinkUrl, type LearningMode } from '../../utils/urlDeepLink';

const CATEGORY_TABS: Array<{ id: 'all' | MissionCategory; label: string }> = [
  { id: 'all', label: 'All (17)' },
  { id: 'basics', label: 'Basics' },
  { id: 'outputs', label: 'LEDs, Audio & Servo' },
  { id: 'motors', label: 'Motors & Drive' },
  { id: 'sensors', label: 'Sensors & IR' },
  { id: 'autonomous', label: 'Autonomous' },
];

export function MissionsModal({
  onClose,
  onNotify,
  onMissionLoaded,
}: {
  onClose: () => void;
  onNotify?: (text: string, tone?: 'ok' | 'error') => void;
  onMissionLoaded?: (missionId: string) => void;
}) {
  const loadStarterProject = useSimulatorStore((s) => s.loadStarterProject);
  const projectName = useSimulatorStore((s) => s.projectName);
  const completedMissions = useSimulatorStore((s) => s.completedMissions);
  const [cat, setCat] = useState<'all' | MissionCategory>('all');
  const [selected, setSelected] = useState<StarterProject>(
    () => GUIDED_MISSIONS.find((m) => m.title === projectName) ?? GUIDED_MISSIONS[0]
  );
  const [copiedMissionId, setCopiedMissionId] = useState<string | null>(null);
  const completedCount = countCompletedMissions(completedMissions);
  const totalStars = countTotalStars(completedMissions);
  const selectedCompletion = completedMissions[selected.id];
  const selectedStars = getMissionStars(selectedCompletion);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered =
    cat === 'all' ? GUIDED_MISSIONS : GUIDED_MISSIONS.filter((m) => m.category === cat);

  const handleLoad = (
    mission: StarterProject,
    autoRun: boolean,
    mode: LearningMode = 'challenge'
  ) => {
    loadStarterProject(mission.id, autoRun, mode);
    onMissionLoaded?.(mission.id);
    onClose();
  };

  const handleCopyLink = async (mission: StarterProject, mode?: LearningMode) => {
    const url = buildDeepLinkUrl(window.location.href, {
      missionNumber: mission.number,
      mode,
      compact: true,
    });
    const key = `${mission.id}:${mode ?? 'default'}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMissionId(key);
      setTimeout(() => setCopiedMissionId((prev) => (prev === key ? null : prev)), 1800);
      onNotify?.(`Copied Mission ${mission.number} QR/share link: ${url}`, 'ok');
    } catch {
      onNotify?.(`Deep link: ${url}`, 'ok');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guided MicroPython Missions"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-sky-400" />
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-100">
                <span>
                  Guided MicroPython Missions ({completedCount}/{GUIDED_MISSIONS.length} Completed)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {totalStars}/{MAX_TOTAL_STARS}
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Opens in Challenge Mode by default (with 3-tier hints &amp; live goal checks) — or load the Full Solution anytime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-slate-800 bg-slate-950/60 px-4 py-2 text-xs">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setCat(t.id);
                const list =
                  t.id === 'all'
                    ? GUIDED_MISSIONS
                    : GUIDED_MISSIONS.filter((m) => m.category === t.id);
                if (list.length > 0 && !list.some((m) => m.id === selected.id)) {
                  setSelected(list[0]);
                }
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                cat === t.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body: List + Detail Card (both columns scroll independently; action footer stays pinned!) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
          {/* Mission list */}
          <div className="min-h-0 overflow-y-auto border-b border-slate-800 md:col-span-5 md:border-b-0 md:border-r">
            {filtered.map((m) => {
              const isActive = m.id === selected.id;
              const completion = completedMissions[m.id];
              const stars = getMissionStars(completion);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m)}
                  className={`flex w-full flex-col gap-0.5 border-b border-slate-800/70 px-3.5 py-2.5 text-left transition ${
                    isActive
                      ? 'bg-sky-500/15 text-sky-200'
                      : 'text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{m.title}</span>
                    {stars > 0 && (
                      <span
                        className="inline-flex shrink-0 items-center gap-1"
                        title={`${stars}/3 stars — ${getStarLabel(stars)}${
                          completion?.passedRealistic ? ' · Realistic Physics passed' : ''
                        }`}
                      >
                        {completion?.passedRealistic && (
                          <Shield className="h-3 w-3 text-emerald-400" aria-label="Realistic passed" />
                        )}
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3].map((n) => (
                            <Star
                              key={n}
                              className={`h-3 w-3 ${
                                n <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                              }`}
                            />
                          ))}
                        </span>
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-1 text-[11px] text-slate-400">
                    {m.description}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Mission Briefing (Scrollable details + ALWAYS-VISIBLE pinned action footer) */}
          <div className="flex min-h-0 flex-col overflow-hidden md:col-span-7">
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-100">{selected.title}</h3>
                  {selectedStars > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3 w-3 ${
                              n <= selectedStars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </span>
                      <span>{getStarLabel(selectedStars)}</span>
                      {selectedCompletion?.passedRealistic && (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400">
                          · <Shield className="h-3 w-3" /> Real
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-slate-300">{selected.description}</p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-sky-300">
                  <Target className="h-3.5 w-3.5" />
                  Mission Goal
                </div>
                <p className="text-slate-300">{selected.goal}</p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-300">
                  <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                  Hardware Components Used
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.hardware.map((hw) => (
                    <span
                      key={hw}
                      className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] text-emerald-300"
                    >
                      {hw}
                    </span>
                  ))}
                  {selected.recommendedArenaId && (
                    <span className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      Arena: {selected.recommendedArenaId}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1 font-semibold text-amber-300">Expected Behavior</div>
                <p className="text-slate-300">{selected.expectedBehavior}</p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-violet-300">
                  <Eye className="h-3.5 w-3.5" />
                  What to Observe &amp; Try
                </div>
                <p className="text-slate-300">{selected.observe}</p>
              </div>
            </div>

            {/* Pinned Action Bar — always visible without scrolling */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/90 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(selected)}
                  title="Copy compact QR code link opening this mission in default Challenge Mode (?m=...)"
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:border-sky-500/50 hover:bg-slate-800"
                >
                  {copiedMissionId === `${selected.id}:default` ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      QR Link (?m={selected.number})
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyLink(selected, 'solution')}
                  title="Copy QR link opening straight to the Full Solution (?m=...&mode=solution)"
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                >
                  {copiedMissionId === `${selected.id}:solution` ? 'Copied!' : 'Solution Link'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoad(selected, true, 'solution')}
                  title="Load & run the full working reference solution"
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
                  Run Solution
                </button>
                <button
                  type="button"
                  onClick={() => handleLoad(selected, false, 'challenge')}
                  title="Open in Challenge Mode with # TODO starter code, progressive hints & live goal checks"
                  className="btn-on-solid flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Start Challenge
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
