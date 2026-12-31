import { BookOpen, Check, Cpu, Eye, Link2, Play, Target, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  GUIDED_MISSIONS,
  type MissionCategory,
  type StarterProject,
} from '../../content/starterProjects';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { buildDeepLinkUrl } from '../../utils/urlDeepLink';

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
  const [cat, setCat] = useState<'all' | MissionCategory>('all');
  const [selected, setSelected] = useState<StarterProject>(
    () => GUIDED_MISSIONS.find((m) => m.title === projectName) ?? GUIDED_MISSIONS[0]
  );
  const [copiedMissionId, setCopiedMissionId] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered =
    cat === 'all' ? GUIDED_MISSIONS : GUIDED_MISSIONS.filter((m) => m.category === cat);

  const handleLoad = (mission: StarterProject, autoRun: boolean) => {
    loadStarterProject(mission.id, autoRun);
    onMissionLoaded?.(mission.id);
    onClose();
  };

  const handleCopyLink = async (mission: StarterProject) => {
    const url = buildDeepLinkUrl(window.location.href, {
      missionNumber: mission.number,
      compact: true,
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMissionId(mission.id);
      setTimeout(() => setCopiedMissionId((prev) => (prev === mission.id ? null : prev)), 1800);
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
              <h2 className="text-sm font-bold text-slate-100">
                Guided MicroPython Missions ({GUIDED_MISSIONS.length})
              </h2>
              <p className="text-[11px] text-slate-400">
                Runnable hands-on experiments covering micro:bit V2, Maqueen Lite 4.2, sensors, and autonomous driving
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

        {/* Body: List + Detail Card */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Mission list */}
          <div className="overflow-y-auto border-b border-slate-800 md:col-span-5 md:border-b-0 md:border-r">
            {filtered.map((m) => {
              const isActive = m.id === selected.id;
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
                  <span className="text-xs font-semibold">{m.title}</span>
                  <span className="line-clamp-1 text-[11px] text-slate-400">
                    {m.description}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Mission Briefing */}
          <div className="flex flex-col justify-between overflow-y-auto p-4 md:col-span-7">
            <div className="space-y-3 text-xs">
              <div>
                <h3 className="text-base font-bold text-slate-100">{selected.title}</h3>
                <p className="mt-1 text-slate-300">{selected.description}</p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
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

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="mb-1 font-semibold text-amber-300">Expected Behavior</div>
                <p className="text-slate-300">{selected.expectedBehavior}</p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-violet-300">
                  <Eye className="h-3.5 w-3.5" />
                  What to Observe &amp; Try
                </div>
                <p className="text-slate-300">{selected.observe}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => void handleCopyLink(selected)}
                title="Copy compact shareable / QR code link for this mission (?m=...)"
                className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:border-sky-500/50 hover:bg-slate-800"
              >
                {copiedMissionId === selected.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Copy QR Link (?m={selected.number})
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoad(selected, false)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Load Code
                </button>
                <button
                  type="button"
                  onClick={() => handleLoad(selected, true)}
                  className="btn-on-solid flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5" />
                  Load &amp; Run Mission
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
