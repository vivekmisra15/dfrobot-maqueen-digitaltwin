import { AlertCircle, CheckCircle2, Info, ShieldCheck, X, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  COMPATIBILITY_MATRIX,
  SIMULATION_LIMITS,
  type SupportLevel,
} from '../../content/compatibilityMatrix';

export function CompatibilityModal({ onClose }: { onClose: () => void }) {
  const [filter, setFilter] = useState<'all' | SupportLevel>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows =
    filter === 'all'
      ? COMPATIBILITY_MATRIX
      : COMPATIBILITY_MATRIX.filter((r) => r.status === filter);

  const counts = {
    full: COMPATIBILITY_MATRIX.filter((r) => r.status === 'full').length,
    approx: COMPATIBILITY_MATRIX.filter((r) => r.status === 'approx').length,
    unsupported: COMPATIBILITY_MATRIX.filter((r) => r.status === 'unsupported').length,
  };

  const badgeFor = (status: SupportLevel) => {
    if (status === 'full') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          Full
        </span>
      );
    }
    if (status === 'approx') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
          <AlertCircle className="h-3 w-3" />
          Approximation
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
        <XCircle className="h-3 w-3" />
        Not Yet
      </span>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hardware and MicroPython Compatibility Matrix"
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
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Hardware &amp; MicroPython API Compatibility Matrix
              </h2>
              <p className="text-[11px] text-slate-400">
                BBC micro:bit V2 + DFRobot Maqueen Lite V4.2 (ROB0148) — honest documentation of full support, approximations, and limits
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

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-slate-950/60 px-4 py-2 text-xs">
          {(
            [
              ['all', `All (${COMPATIBILITY_MATRIX.length})`],
              ['full', `Fully Supported (${counts.full})`],
              ['approx', `With Approximations (${counts.approx})`],
              ['unsupported', `Not Yet Supported (${counts.unsupported})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                filter === id
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Matrix Table + Limits */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-3 py-2">Subsystem</th>
                  <th className="px-3 py-2">Feature</th>
                  <th className="px-3 py-2">API / Pin</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {rows.map((r) => (
                  <tr key={`${r.domain}-${r.feature}`} className="bg-slate-900/60 hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-400">
                      {r.domain}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-200">{r.feature}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-sky-300">{r.apiOrPin}</td>
                    <td className="whitespace-nowrap px-3 py-2">{badgeFor(r.status)}</td>
                    <td className="px-3 py-2 text-slate-300">{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Documented Simulation Limits */}
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-300">
              <Info className="h-3.5 w-3.5" />
              Documented Simulation Limits &amp; Physical Approximations
            </div>
            <ul className="list-disc space-y-1 pl-5 text-slate-300">
              {SIMULATION_LIMITS.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
