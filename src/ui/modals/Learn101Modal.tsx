import {
  Check,
  Code2,
  Compass,
  Copy,
  Cpu,
  Eye,
  GraduationCap,
  Lightbulb,
  Link2,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  MAQUEEN_101_HOTSPOTS,
  MICROBIT_101_HOTSPOTS,
  PYTHON_101_CARDS,
  type HardwareHotspot,
} from '../../content/learn101Content';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { buildDeepLinkUrl, type Learn101Tab } from '../../utils/urlDeepLink';

interface Learn101ModalProps {
  initialTab?: Learn101Tab;
  onClose: () => void;
  onStartTour: () => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
  onSnippetLoaded?: (spot: HardwareHotspot) => void;
}

function MicrobitDiagramSvg({
  hotspots,
  selectedId,
  onSelect,
}: {
  hotspots: HardwareHotspot[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <svg
      viewBox="0 0 320 240"
      className="w-full rounded-xl border border-slate-800 bg-slate-950/90"
      role="img"
      aria-label="Interactive BBC micro:bit V2 diagram"
    >
      {/* Subtle board shadow & PCB */}
      <rect x="26" y="18" width="268" height="202" rx="18" fill="#111827" stroke="#334155" strokeWidth="2.5" />
      {/* Decorative diagonal accent stripe */}
      <path d="M26 56 L78 18 L112 18 L26 84 Z" fill="#0284c7" opacity="0.22" />

      {/* Gold Touch Logo */}
      <rect x="130" y="32" width="60" height="22" rx="11" fill="#eab308" stroke="#fef08a" strokeWidth="1.5" />
      <circle cx="147" cy="43" r="4.5" fill="#111827" />
      <circle cx="173" cy="43" r="4.5" fill="#111827" />

      {/* Microphone LED + Speaker badge */}
      <circle cx="230" cy="46" r="4" fill="#ef4444" opacity="0.85" />
      <rect x="242" y="38" width="32" height="22" rx="5" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
      <text x="258" y="52" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
        SPK
      </text>

      {/* Button A */}
      <rect x="46" y="92" width="44" height="40" rx="8" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
      <circle cx="68" cy="112" r="11" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
      <text x="68" y="145" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
        A
      </text>

      {/* Button B */}
      <rect x="230" y="92" width="44" height="40" rx="8" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
      <circle cx="252" cy="112" r="11" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
      <text x="252" y="145" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
        B
      </text>

      {/* 5x5 LED Matrix */}
      <rect x="114" y="68" width="92" height="88" rx="8" fill="#090d16" stroke="#334155" strokeWidth="1.5" />
      {[0, 1, 2, 3, 4].map((row) =>
        [0, 1, 2, 3, 4].map((col) => {
          const isHeart =
            (row === 0 && (col === 1 || col === 3)) ||
            (row === 1 && col !== 2) ||
            (row === 2 && (col === 0 || col === 4)) ||
            (row === 3 && (col === 1 || col === 3)) ||
            (row === 4 && col === 2);
          return (
            <rect
              key={`${row}-${col}`}
              x={124 + col * 16}
              y={78 + row * 15}
              width="7"
              height="9"
              rx="2"
              fill={isHeart ? '#f43f5e' : '#1e293b'}
            />
          );
        })
      )}

      {/* Gold Edge Connector */}
      <path d="M40 184 H280 V220 H40 Z" fill="#ca8a04" opacity="0.92" />
      {[
        { label: '0', x: 64 },
        { label: '1', x: 112 },
        { label: '2', x: 160 },
        { label: '3V', x: 208 },
        { label: 'GND', x: 256 },
      ].map((pad) => (
        <g key={pad.label}>
          <circle cx={pad.x} cy={204} r="10" fill="#111827" stroke="#fef08a" strokeWidth="2.5" />
          <text
            x={pad.x}
            y={180}
            textAnchor="middle"
            fill="#fef08a"
            fontSize="9"
            fontWeight="700"
            fontFamily="monospace"
          >
            {pad.label}
          </text>
        </g>
      ))}

      {/* Interactive Hotspot Pins */}
      {hotspots.map((spot, idx) => {
        const active = spot.id === selectedId;
        return (
          <g
            key={spot.id}
            onClick={() => onSelect(spot.id)}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={spot.label}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(spot.id);
              }
            }}
          >
            {active && (
              <circle cx={spot.x} cy={spot.y} r="17" fill="#38bdf8" opacity="0.28" />
            )}
            <circle
              cx={spot.x}
              cy={spot.y}
              r={active ? 11.5 : 9.5}
              fill={active ? '#0ea5e9' : '#0f172a'}
              stroke={active ? '#e0f2fe' : '#38bdf8'}
              strokeWidth="2"
            />
            <text
              x={spot.x}
              y={spot.y + 3.5}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="700"
            >
              {idx + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MaqueenDiagramSvg({
  hotspots,
  selectedId,
  onSelect,
}: {
  hotspots: HardwareHotspot[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <svg
      viewBox="0 0 320 240"
      className="w-full rounded-xl border border-slate-800 bg-slate-950/90"
      role="img"
      aria-label="Interactive DFRobot Maqueen Lite 4.2 chassis diagram"
    >
      {/* Left & Right Rubber Wheels */}
      <rect x="46" y="96" width="24" height="72" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
      <rect x="250" y="96" width="24" height="72" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
      {/* Wheel treads */}
      {[106, 118, 130, 142, 154].map((wy) => (
        <g key={wy}>
          <line x1="48" y1={wy} x2="68" y2={wy} stroke="#334155" strokeWidth="2" />
          <line x1="252" y1={wy} x2="272" y2={wy} stroke="#334155" strokeWidth="2" />
        </g>
      ))}

      {/* Main Maqueen Lite 4.2 Black PCB Chassis */}
      <rect x="74" y="34" width="172" height="178" rx="28" fill="#111827" stroke="#334155" strokeWidth="2.5" />

      {/* HC-SR04 Ultrasonic Module (front top) */}
      <rect x="114" y="14" width="92" height="24" rx="6" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1.5" />
      <circle cx="136" cy="26" r="7.5" fill="#0f172a" stroke="#93c5fd" strokeWidth="2" />
      <circle cx="184" cy="26" r="7.5" fill="#0f172a" stroke="#93c5fd" strokeWidth="2" />

      {/* Front Red Headlights (P8 / P12) */}
      <circle cx="102" cy="54" r="7" fill="#ef4444" stroke="#fca5a5" strokeWidth="1.5" />
      <circle cx="218" cy="54" r="7" fill="#ef4444" stroke="#fca5a5" strokeWidth="1.5" />

      {/* Line Sensors under nose (P13 / P14) */}
      <rect x="136" y="58" width="48" height="16" rx="4" fill="#1e293b" stroke="#475569" strokeWidth="1.2" />
      <circle cx="148" cy="66" r="3.5" fill="#38bdf8" />
      <circle cx="172" cy="66" r="3.5" fill="#38bdf8" />

      {/* micro:bit Edge Slot & I2C 0x10 Coprocessor */}
      <rect x="104" y="92" width="112" height="52" rx="8" fill="#090d16" stroke="#0284c7" strokeWidth="1.8" />
      <rect x="116" y="102" width="88" height="10" rx="2" fill="#ca8a04" opacity="0.85" />
      <text x="160" y="132" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontFamily="monospace" fontWeight="700">
        micro:bit Slot · I2C 0x10
      </text>

      {/* P0 Buzzer & Switch on right side */}
      <circle cx="224" cy="132" r="10" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.5" />
      <circle cx="224" cy="132" r="3.5" fill="#f59e0b" />

      {/* 4x WS2812B RGB Underglow LEDs */}
      {[
        { x: 102, y: 190, c: '#ef4444' },
        { x: 140, y: 198, c: '#22c55e' },
        { x: 180, y: 198, c: '#3b82f6' },
        { x: 218, y: 190, c: '#a855f7' },
      ].map((led, i) => (
        <circle key={i} cx={led.x} cy={led.y} r="6.5" fill={led.c} stroke="#f8fafc" strokeWidth="1.2" opacity="0.9" />
      ))}

      {/* Interactive Hotspot Pins */}
      {hotspots.map((spot, idx) => {
        const active = spot.id === selectedId;
        return (
          <g
            key={spot.id}
            onClick={() => onSelect(spot.id)}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label={spot.label}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(spot.id);
              }
            }}
          >
            {active && (
              <circle cx={spot.x} cy={spot.y} r="17" fill="#10b981" opacity="0.28" />
            )}
            <circle
              cx={spot.x}
              cy={spot.y}
              r={active ? 11.5 : 9.5}
              fill={active ? '#10b981' : '#0f172a'}
              stroke={active ? '#d1fae5' : '#34d399'}
              strokeWidth="2"
            />
            <text
              x={spot.x}
              y={spot.y + 3.5}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="700"
            >
              {idx + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Learn101Modal({
  initialTab = 'microbit',
  onClose,
  onStartTour,
  onNotify,
  onSnippetLoaded,
}: Learn101ModalProps) {
  const loadSnippetProject = useSimulatorStore((s) => s.loadSnippetProject);
  const [tab, setTab] = useState<Learn101Tab>(initialTab);
  const [selectedMbId, setSelectedMbId] = useState(MICROBIT_101_HOTSPOTS[0].id);
  const [selectedMqId, setSelectedMqId] = useState(MAQUEEN_101_HOTSPOTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeHotspots = tab === 'microbit' ? MICROBIT_101_HOTSPOTS : MAQUEEN_101_HOTSPOTS;
  const selectedId = tab === 'microbit' ? selectedMbId : selectedMqId;
  const setSelectedId = tab === 'microbit' ? setSelectedMbId : setSelectedMqId;
  const activeSpot =
    activeHotspots.find((h) => h.id === selectedId) ?? activeHotspots[0];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('Copy failed — please select and copy the text manually.', 'error');
    }
  };

  const handleTrySnippet = async (spot: HardwareHotspot) => {
    const res = await loadSnippetProject(spot.snippetTitle, spot.snippetCode, {
      arenaId: spot.snippetArenaId,
      autoRun: true,
    });
    onSnippetLoaded?.(spot);
    onClose();
    const backupNote = res.backedUp
      ? ' (Your previous unsaved code was backed up under Saved.)'
      : '';
    onNotify(`Running "${spot.snippetTitle}" — ${spot.watchWhere}${backupNote}`, 'ok');
  };

  const handleCopyTabLink = async () => {
    const link = buildDeepLinkUrl(window.location.href, { learnTab: tab });
    await handleCopy(`tab-link-${tab}`, link);
    onNotify(`Copied Learn 101 link: ${link}`, 'ok');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hardware and MicroPython 101 Explorer"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-xs sm:p-4"
      style={{ backgroundColor: 'var(--modal-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/40">
              <GraduationCap className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Hardware &amp; MicroPython 101 Explorer
              </h2>
              <p className="text-[11px] text-slate-400">
                Click any component on the BBC micro:bit V2 or DFRobot Maqueen Lite 4.2 to learn what it does and try it live
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyTabLink}
              title="Copy a direct link to this 101 guide (great for sharing or QR codes)"
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white"
            >
              {copiedId === `tab-link-${tab}` ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Link2 className="h-3.5 w-3.5 text-sky-400" />
              )}
              Copy Link
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Hardware 101"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/60 px-4 py-2">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('microbit')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                tab === 'microbit'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              1. BBC micro:bit V2 (The Brain)
            </button>
            <button
              type="button"
              onClick={() => setTab('maqueen')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                tab === 'maqueen'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              2. Maqueen Lite 4.2 (The Body)
            </button>
            <button
              type="button"
              onClick={() => setTab('python')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                tab === 'python'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              3. MicroPython Quick Reference
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-sky-300 transition hover:border-sky-500/50 hover:bg-slate-800"
          >
            <Compass className="h-3.5 w-3.5" />
            Take 60s Workbench Tour
          </button>
        </div>

        {/* Body */}
        {tab === 'python' ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2">
            {PYTHON_101_CARDS.map((card) => {
              const borderAccent = {
                sky: 'border-sky-500/30',
                violet: 'border-violet-500/30',
                emerald: 'border-emerald-500/30',
                amber: 'border-amber-500/30',
              }[card.accent];
              const titleAccent = {
                sky: 'text-sky-300',
                violet: 'text-violet-300',
                emerald: 'text-emerald-300',
                amber: 'text-amber-300',
              }[card.accent];

              return (
                <div
                  key={card.id}
                  className={`flex flex-col rounded-xl border ${borderAccent} bg-slate-950/75 p-3.5`}
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <h3 className={`text-xs font-bold ${titleAccent}`}>{card.title}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">{card.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(card.id, card.code)}
                      className="flex shrink-0 items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
                    >
                      {copiedId === card.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="flex-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-slate-200">
                    {card.code}
                  </pre>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12">
            {/* Left Column: Interactive Diagram + Numbered Pill Selector */}
            <div className="flex flex-col gap-3 border-b border-slate-800 p-4 md:col-span-5 md:border-b-0 md:border-r">
              <div className="text-[11px] text-slate-400">
                {tab === 'microbit' ? (
                  <>
                    <strong className="text-sky-300">How they fit together:</strong> The{' '}
                    <strong className="text-slate-200">BBC micro:bit V2</strong> is the programmable
                    brain. Click any numbered pin below:
                  </>
                ) : (
                  <>
                    <strong className="text-emerald-300">How they fit together:</strong> Your
                    micro:bit plugs into the <strong className="text-slate-200">Maqueen Lite 4.2</strong>{' '}
                    robot chassis, giving it wheels, lights, and sensors. Click any part below:
                  </>
                )}
              </div>

              {tab === 'microbit' ? (
                <MicrobitDiagramSvg
                  hotspots={MICROBIT_101_HOTSPOTS}
                  selectedId={selectedMbId}
                  onSelect={setSelectedMbId}
                />
              ) : (
                <MaqueenDiagramSvg
                  hotspots={MAQUEEN_101_HOTSPOTS}
                  selectedId={selectedMqId}
                  onSelect={setSelectedMqId}
                />
              )}

              <div className="flex flex-wrap gap-1.5">
                {activeHotspots.map((spot, idx) => {
                  const active = spot.id === activeSpot.id;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => setSelectedId(spot.id)}
                      className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? tab === 'microbit'
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-slate-200">
                        {idx + 1}
                      </span>
                      {spot.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Selected Component Explanation + Live Try-It Snippet */}
            <div className="flex flex-col justify-between gap-3 p-4 md:col-span-7">
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{activeSpot.label}</h3>
                    <span className="mt-1 inline-block rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                      {activeSpot.pinsOrBus}
                    </span>
                  </div>
                </div>

                <p className="leading-relaxed text-slate-300">{activeSpot.summary}</p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
                      <Lightbulb className="h-3.5 w-3.5" />
                      Easy Analogy
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      {activeSpot.analogy}
                    </p>
                  </div>
                  <div className="rounded-lg border border-violet-500/25 bg-violet-500/5 p-2.5">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-violet-300">
                      <Eye className="h-3.5 w-3.5" />
                      Where to Look
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      {activeSpot.watchWhere}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-semibold text-slate-300">
                      Live MicroPython Snippet
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(activeSpot.id, activeSpot.snippetCode)}
                      className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700 hover:text-white"
                    >
                      {copiedId === activeSpot.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Code
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-h-52 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                    {activeSpot.snippetCode}
                  </pre>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <span className="text-[11px] text-slate-400">
                  Running a 101 snippet auto-saves any unsaved custom code under <strong>Saved</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => void handleTrySnippet(activeSpot)}
                  className="btn-on-solid flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5" />
                  Try in Simulator
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
