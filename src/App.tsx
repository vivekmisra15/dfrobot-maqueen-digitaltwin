import {
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  Square,
  StepForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { downloadProjectAsMicrobitHex } from './export/microbitHexExport';
import { useSimulatorStore } from './store/useSimulatorStore';
import { IRRemoteAndConfigPanel } from './ui/dashboard/IRRemoteAndConfigPanel';
import { MaqueenLiteBoard } from './ui/dashboard/MaqueenLiteBoard';
import { MicrobitV2Board } from './ui/dashboard/MicrobitV2Board';
import { SensorControlPanel } from './ui/dashboard/SensorControlPanel';
import { ConsoleAndLogsPanel } from './ui/debugger/ConsoleAndLogsPanel';
import { PythonEditor } from './ui/editor/PythonEditor';
import { CompatibilityModal } from './ui/modals/CompatibilityModal';
import { MissionsModal } from './ui/modals/MissionsModal';
import { ArenaViewport } from './ui/viewport/ArenaViewport';

const SPEED_OPTIONS = [
  { label: '0.25×', value: 25 },
  { label: '0.5×', value: 50 },
  { label: '1×', value: 100 },
  { label: '2×', value: 200 },
  { label: '4×', value: 400 },
];

export function App() {
  const initRuntime = useSimulatorStore((s) => s.initRuntime);
  const workerReady = useSimulatorStore((s) => s.workerReady);
  const sabEnabled = useSimulatorStore((s) => s.sabEnabled);
  const status = useSimulatorStore((s) => s.status);
  const speedPercent = useSimulatorStore((s) => s.speedPercent);
  const muted = useSimulatorStore((s) => s.muted);
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const projectName = useSimulatorStore((s) => s.projectName);
  const files = useSimulatorStore((s) => s.files);
  const savedProjects = useSimulatorStore((s) => s.savedProjects);

  const run = useSimulatorStore((s) => s.run);
  const pause = useSimulatorStore((s) => s.pause);
  const resume = useSimulatorStore((s) => s.resume);
  const stepOnce = useSimulatorStore((s) => s.stepOnce);
  const stop = useSimulatorStore((s) => s.stop);
  const reset = useSimulatorStore((s) => s.reset);
  const setSpeed = useSimulatorStore((s) => s.setSpeed);
  const toggleMute = useSimulatorStore((s) => s.toggleMute);
  const setProjectName = useSimulatorStore((s) => s.setProjectName);
  const saveCurrentProject = useSimulatorStore((s) => s.saveCurrentProject);
  const loadSavedProject = useSimulatorStore((s) => s.loadSavedProject);
  const logSystemMessage = useSimulatorStore((s) => s.logSystemMessage);

  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exportingHex, setExportingHex] = useState(false);
  const [showMissions, setShowMissions] = useState(false);
  const [showCompat, setShowCompat] = useState(false);
  const [rightTab, setRightTab] = useState<'hardware' | 'remote_config' | 'microbit_sensors'>(
    'hardware'
  );

  useEffect(() => {
    initRuntime();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [initRuntime]);

  const showToastMsg = (text: string, tone: 'ok' | 'error' = 'ok', durationMs = 5000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), durationMs);
  };

  const simMs = snapshot?.simTimeMs ?? 0;
  const formattedTime = `${String(Math.floor(simMs / 60000)).padStart(2, '0')}:${String(
    Math.floor((simMs % 60000) / 1000)
  ).padStart(2, '0')}.${String(simMs % 1000).padStart(3, '0')}`;

  const handleSave = async () => {
    await saveCurrentProject();
    showToastMsg('Project saved locally in browser!', 'ok', 3500);
  };

  const handleExportHex = async () => {
    if (exportingHex) return;
    setExportingHex(true);
    try {
      const info = await downloadProjectAsMicrobitHex(projectName, files);
      const summary = `Exported ${info.filename} — bundled: ${info.bundledFiles.join(', ')} (${info.usedBytes}/${info.totalBytes} B)`;
      showToastMsg(summary, 'ok', 5500);
      logSystemMessage(`[.hex Export] ${summary}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToastMsg(`Hex export error: ${msg}`, 'error', 6000);
      logSystemMessage(`[.hex Export Error] ${msg}`);
    } finally {
      setExportingHex(false);
    }
  };

  const statusBadge = {
    idle: { label: 'Ready', cls: 'bg-slate-800 text-slate-300' },
    running: { label: 'Running', cls: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40' },
    paused: { label: 'Paused', cls: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40' },
    stopped: { label: 'Stopped', cls: 'bg-slate-800 text-slate-300' },
    error: { label: 'Error', cls: 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40' },
  }[status];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-900/95 px-2.5 py-1.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 ring-1 ring-sky-500/40">
              <Cpu className="h-4 w-4" />
            </div>
            <div className="whitespace-nowrap">
              <h1 className="text-xs font-bold leading-tight text-slate-100">
                Maqueen Lite Digital Twin
              </h1>
              <p className="text-[10px] text-slate-400">
                micro:bit V2 · Maqueen Lite 4.2
              </p>
            </div>
          </div>

          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            title={projectName}
            aria-label="Project name"
            className="hidden w-36 rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 text-xs font-medium text-slate-200 outline-none focus:border-sky-500 xl:block 2xl:w-48"
          />
        </div>

        {/* Transport & Debugger Controls */}
        <div className="flex items-center gap-1.5">
          {status === 'running' ? (
            <button
              type="button"
              onClick={pause}
              disabled={!sabEnabled}
              title={sabEnabled ? 'Pause simulation' : 'Pause requires Cross-Origin Isolation'}
              className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
            >
              <Pause className="h-3.5 w-3.5" />
              Pause
            </button>
          ) : status === 'paused' ? (
            <button
              type="button"
              onClick={resume}
              className="flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Play className="h-3.5 w-3.5" />
              Resume
            </button>
          ) : (
            <button
              type="button"
              onClick={run}
              disabled={!workerReady}
              className="flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              Run
            </button>
          )}

          {/* Single-Step Debugger Button */}
          <button
            type="button"
            onClick={stepOnce}
            disabled={!workerReady || !sabEnabled}
            title={
              status === 'paused'
                ? 'Execute next Python line and pause'
                : status === 'running'
                ? 'Pause at the next Python line'
                : 'Start in Single-Step mode (pauses on line 1)'
            }
            className="flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-40"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step
          </button>

          <button
            type="button"
            onClick={stop}
            disabled={status !== 'running' && status !== 'paused'}
            className="flex items-center gap-1 rounded-md bg-rose-600/90 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Square className="h-3.5 w-3.5" />
            Stop
          </button>

          <button
            type="button"
            onClick={reset}
            title="Reset virtual hardware & clock"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <select
            value={speedPercent}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Simulation speed"
            className="rounded-md border border-slate-700 bg-slate-950 px-1.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-sky-500"
          >
            {SPEED_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="hidden items-center gap-1 rounded-md border border-slate-800 bg-slate-950 px-2 py-1.5 font-mono text-xs text-sky-300 md:flex">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {formattedTime}
          </div>

          <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowMissions(true)}
            className="flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Missions
          </button>

          {savedProjects.length > 0 && (
            <div className="relative flex items-center">
              <FolderOpen className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-amber-400" />
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) loadSavedProject(e.target.value);
                  e.target.value = '';
                }}
                aria-label="Open saved project"
                className="rounded-md border border-slate-700 bg-slate-950 py-1.5 pl-7 pr-2 text-xs text-slate-200 outline-none focus:border-sky-500"
              >
                <option value="" disabled>
                  Saved ({savedProjects.length})
                </option>
                {savedProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            title="Save project locally in browser"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>

          <button
            type="button"
            onClick={handleExportHex}
            disabled={exportingHex}
            title="Download a flashable BBC micro:bit V2 .hex file bundling main.py, custom modules, and maqueen.py"
            className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {exportingHex ? 'Packing…' : '.hex'}
          </button>

          <button
            type="button"
            onClick={() => setShowCompat(true)}
            title="Hardware & MicroPython API Compatibility Matrix"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden 2xl:inline">Compat</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Prominent floating toast anchored right below the top bar */}
      {toast && (
        <div
          role="status"
          className={`fixed right-3 top-14 z-50 flex max-w-lg items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-2xl backdrop-blur ${
            toast.tone === 'error'
              ? 'border-rose-500/50 bg-rose-950/95 text-rose-200'
              : 'border-emerald-500/50 bg-slate-900/95 text-emerald-300'
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.tone === 'error' ? 'text-rose-400' : 'text-emerald-400'
            }`}
          />
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main 3-Pane Desktop Workbench (Left: Code+Console | Center: 2D Arena | Right: Hardware Dashboard) */}
      <main className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
        {/* Pane 1: Multi-file Python Editor + Console/Charts/Pins/I2C/Events Drawer */}
        <section className="flex min-h-[420px] flex-col border-b border-slate-800 lg:col-span-4 lg:min-h-0 lg:border-b-0 lg:border-r">
          <div className="min-h-0 flex-[3] overflow-hidden">
            <PythonEditor />
          </div>
          <div className="min-h-0 flex-[2] overflow-hidden">
            <ConsoleAndLogsPanel />
          </div>
        </section>

        {/* Pane 2: 2D Robot Driving Arena & Interactive Environment Builder */}
        <section className="flex min-h-[380px] flex-col border-b border-slate-800 lg:col-span-5 lg:min-h-0 lg:border-b-0 lg:border-r">
          <ArenaViewport />
        </section>

        {/* Pane 3: Independent Maqueen Lite 4.2 + BBC micro:bit V2 Hardware Dashboard */}
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto bg-slate-950/90 p-3 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setRightTab('hardware')}
                className={`rounded px-2 py-1 font-medium transition ${
                  rightTab === 'hardware'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Hardware
              </button>
              <button
                type="button"
                onClick={() => setRightTab('remote_config')}
                className={`rounded px-2 py-1 font-medium transition ${
                  rightTab === 'remote_config'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                IR &amp; Config
              </button>
              <button
                type="button"
                onClick={() => setRightTab('microbit_sensors')}
                className={`rounded px-2 py-1 font-medium transition ${
                  rightTab === 'microbit_sensors'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                V2 Sensors
              </button>
            </div>

            <span
              className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium ${
                sabEnabled
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
              title={
                sabEnabled
                  ? 'SharedArrayBuffer active: instant Pause/Step/Stop & real-time inputs'
                  : 'Cross-Origin Isolation not active: running in fallback mode'
              }
            >
              {sabEnabled ? 'Worker + SAB' : 'Worker Fallback'}
            </span>
          </div>

          {rightTab === 'hardware' && (
            <>
              <MaqueenLiteBoard />
              <MicrobitV2Board />
            </>
          )}

          {rightTab === 'remote_config' && <IRRemoteAndConfigPanel />}

          {rightTab === 'microbit_sensors' && (
            <>
              <MicrobitV2Board />
              <SensorControlPanel />
            </>
          )}
        </aside>
      </main>

      {showMissions && <MissionsModal onClose={() => setShowMissions(false)} />}
      {showCompat && <CompatibilityModal onClose={() => setShowCompat(false)} />}
    </div>
  );
}

export default App;
