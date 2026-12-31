import { ArrowRight, Compass, Cpu, GraduationCap, X } from 'lucide-react';
import { useEffect } from 'react';

interface WelcomeModalProps {
  dontShowOnStartup: boolean;
  onToggleDontShow: (next: boolean) => void;
  onOpenLearn101: () => void;
  onStartTour: () => void;
  onClose: () => void;
}

/**
 * Calm, minimal 2-choice welcome splash ("less is more"):
 * 1) Explore Interactive Hardware & MicroPython 101
 * 2) Skip 101 -> Take the 6-Step Interactive Spotlight Tour
 * Always reopenable later via the top-bar "Learn ▾" menu.
 */
export function WelcomeModal({
  dontShowOnStartup,
  onToggleDontShow,
  onOpenLearn101,
  onStartTour,
  onClose,
}: WelcomeModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Maqueen Lite Digital Twin"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Calm Header */}
        <div className="relative border-b border-dashed border-slate-700 px-6 pb-5 pt-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close welcome splash"
            className="absolute right-4 top-4 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2.5 text-sky-400">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10">
              <Cpu className="h-4.5 w-4.5" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              BBC micro:bit V2 · DFRobot Maqueen Lite 4.2
            </span>
          </div>

          <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-100">
            Welcome to the Maqueen Digital Twin
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Write real MicroPython, test every motor and sensor in a live 2D arena, and export
            flashable <code className="font-mono text-emerald-300">.hex</code> files to physical
            hardware. Where would you like to start?
          </p>
        </div>

        {/* Two Clear Choices */}
        <div className="space-y-3 px-6 py-5">
          <button
            type="button"
            onClick={onOpenLearn101}
            className="group flex w-full items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-sky-500/10 p-4 text-left transition hover:border-sky-500 hover:bg-sky-500/15"
          >
            <div className="flex items-start gap-3.5">
              <div className="btn-on-solid mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-100">
                    Interactive Hardware &amp; MicroPython 101 Explorer
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Click parts on the micro:bit V2 &amp; Maqueen Lite to learn how they work and run
                  live snippets.
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-sky-400 transition group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={onStartTour}
            className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-left transition hover:border-slate-500 hover:bg-slate-800/70"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-emerald-400">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-100">
                  Skip 101 → 6-Step Interactive Spotlight Tour
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Already know the hardware? Take a quick 60-second walkthrough of the simulator
                  panes.
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-200" />
          </button>
        </div>

        {/* Quiet Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/80 px-6 py-3.5">
          <div className="space-y-0.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 select-none">
              <input
                type="checkbox"
                checked={dontShowOnStartup}
                onChange={(e) => onToggleDontShow(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-600 accent-sky-600"
              />
              Don&apos;t show automatically on startup
            </label>
            <p className="text-[11px] text-slate-500">
              Reopen 101, Tours, or this splash anytime from <strong className="text-slate-300">Learn ▾</strong> in the top bar.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-400 underline decoration-slate-600 underline-offset-4 transition hover:text-slate-100"
          >
            Go straight to coding
          </button>
        </div>
      </div>
    </div>
  );
}
