import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cpu,
  LineChart,
  Terminal,
  Trash2,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { Tooltip } from '../common/Tooltip';
import { TelemetryPanel } from './TelemetryPanel';

type DrawerTab = 'console' | 'telemetry' | 'pins' | 'i2c' | 'events';

interface ConsoleAndLogsPanelProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function ConsoleAndLogsPanel({
  collapsed = false,
  onToggleCollapse,
}: ConsoleAndLogsPanelProps) {
  const [tab, setTab] = useState<DrawerTab>('console');
  const consoleEntries = useSimulatorStore((s) => s.consoleEntries);
  const clearConsole = useSimulatorStore((s) => s.clearConsole);
  const jumpToSource = useSimulatorStore((s) => s.jumpToSource);
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const errorMessage = useSimulatorStore((s) => s.errorMessage);

  const consoleScrollRef = useRef<HTMLDivElement | null>(null);
  const lastSeenConsoleIdRef = useRef<number>(0);
  const lastConsoleId = consoleEntries.length > 0 ? consoleEntries[consoleEntries.length - 1].id : 0;

  useEffect(() => {
    if (tab === 'console') {
      lastSeenConsoleIdRef.current = lastConsoleId;
      const el = consoleScrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [lastConsoleId, tab]);

  // Auto-switch to Console (and uncollapse if hidden) when a Python runtime error arrives
  useEffect(() => {
    if (errorMessage) {
      setTab('console');
      if (collapsed && onToggleCollapse) {
        onToggleCollapse();
      }
    }
  }, [collapsed, errorMessage, onToggleCollapse]);

  const unreadConsoleCount =
    tab === 'console'
      ? 0
      : consoleEntries.filter((e) => e.id > lastSeenConsoleIdRef.current).length;

  const pins = snapshot?.microbit.pins ?? [];
  const telemetry = snapshot?.telemetry ?? [];
  const i2cLog = snapshot?.recentI2C ?? [];
  const events = snapshot?.recentEvents ?? [];

  return (
    <div className="flex h-full flex-col border-t border-slate-800 bg-slate-950">
      {/* Tab bar */}
      <div className="flex items-center justify-between gap-1 border-b border-slate-800 bg-slate-900 px-1.5 py-1 text-[11px]">
        <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto">
          <Tooltip label="Python print() output and error tracebacks" placement="top">
            <button
              type="button"
              onClick={() => {
                setTab('console');
                if (collapsed && onToggleCollapse) onToggleCollapse();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 font-medium transition ${
                tab === 'console'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              Console
              {unreadConsoleCount > 0 && (
                <span className="rounded bg-sky-500/20 px-1 text-[10px] text-sky-300">
                  +{unreadConsoleCount}
                </span>
              )}
              {errorMessage && (
                <span className="h-2 w-2 rounded-full bg-rose-500" title="Python error" />
              )}
            </button>
          </Tooltip>

          <Tooltip label="Live Motor PWM, Wheel Speed & Ultrasonic/Line Charts" placement="top">
            <button
              type="button"
              onClick={() => {
                setTab('telemetry');
                if (collapsed && onToggleCollapse) onToggleCollapse();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 font-medium transition ${
                tab === 'telemetry'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <LineChart className="h-3.5 w-3.5" />
              Charts
            </button>
          </Tooltip>

          <Tooltip label="Live electrical states of micro:bit pins P0–P20" placement="top">
            <button
              type="button"
              onClick={() => {
                setTab('pins');
                if (collapsed && onToggleCollapse) onToggleCollapse();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 font-medium transition ${
                tab === 'pins'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Pins
            </button>
          </Tooltip>

          <Tooltip label="Raw I2C 0x10 motor/servo packets with clickable line numbers" placement="top">
            <button
              type="button"
              onClick={() => {
                setTab('i2c');
                if (collapsed && onToggleCollapse) onToggleCollapse();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 font-medium transition ${
                tab === 'i2c'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              I2C
              {i2cLog.length > 0 && (
                <span className="rounded bg-slate-800 px-1 text-[10px] text-slate-300">
                  {i2cLog.length}
                </span>
              )}
            </button>
          </Tooltip>

          <Tooltip label="Hardware events, collisions, IR keys & pin-conflict warnings" placement="top">
            <button
              type="button"
              onClick={() => {
                setTab('events');
                if (collapsed && onToggleCollapse) onToggleCollapse();
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 font-medium transition ${
                tab === 'events'
                  ? 'bg-slate-800 text-sky-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Events
              {events.length > 0 && (
                <span className="rounded bg-slate-800 px-1 text-[10px] text-slate-300">
                  {events.length}
                </span>
              )}
            </button>
          </Tooltip>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {tab === 'console' && !collapsed && (
            <Tooltip label="Clear console output" placement="top">
              <button
                type="button"
                onClick={clearConsole}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </Tooltip>
          )}
          {onToggleCollapse && (
            <Tooltip label={collapsed ? 'Expand Console & Inspector' : 'Collapse drawer for more code space'} placement="top">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand Console drawer' : 'Collapse Console drawer'}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Tab content */}
      {!collapsed && (
      <div
        ref={consoleScrollRef}
        className="min-h-0 flex-1 overflow-auto p-2 font-mono text-xs"
      >
        {tab === 'console' && (
          <div className="space-y-0.5">
            {consoleEntries.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                Console output and Python tracebacks appear here when you click Run.
              </div>
            ) : (
              consoleEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`whitespace-pre-wrap break-words leading-relaxed ${
                    entry.stream === 'stderr'
                      ? 'text-rose-400'
                      : entry.stream === 'system'
                      ? 'text-sky-400'
                      : 'text-slate-200'
                  }`}
                >
                  <span className="mr-2 select-none text-[10px] text-slate-600">
                    [{(entry.simTimeMs / 1000).toFixed(3)}s]
                  </span>
                  {entry.text}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'telemetry' && <TelemetryPanel telemetry={telemetry} />}

        {tab === 'pins' && (
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-7">
            {pins.map((p) => (
              <div
                key={p.id}
                className={`rounded border px-2 py-1.5 ${
                  p.mode === 'unused'
                    ? 'border-slate-800/80 bg-slate-900/40 text-slate-500'
                    : 'border-sky-500/30 bg-slate-900 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>P{p.id}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      p.digitalValue === 1 ? 'bg-emerald-400' : 'bg-slate-700'
                    }`}
                  />
                </div>
                <div className="truncate text-[10px] text-slate-400">{p.mode}</div>
                <div className="text-[10px] text-sky-300">
                  D:{p.digitalValue} A:{p.analogValue}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'i2c' && (
          <div className="space-y-1">
            {i2cLog.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                No I2C transactions recorded yet. Calls to i2c.init(), i2c.scan(), i2c.write(), and i2c.read() appear here.
              </div>
            ) : (
              i2cLog.map((tx) => (
                <div
                  key={tx.id}
                  className={`flex flex-wrap items-center gap-2 rounded px-2 py-1 ${
                    tx.ok ? 'bg-slate-900 text-slate-200' : 'bg-rose-950/50 text-rose-300'
                  }`}
                >
                  <span className="text-[10px] text-slate-500">
                    {(tx.simTimeMs / 1000).toFixed(3)}s
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-sky-300">
                    {tx.op}
                  </span>
                  {tx.addr > 0 && (
                    <span className="text-amber-300">
                      0x{tx.addr.toString(16).padStart(2, '0')}
                    </span>
                  )}
                  {tx.bytes.length > 0 && (
                    <span className="text-slate-300">
                      [{tx.bytes.map((b) => `0x${b.toString(16).padStart(2, '0')}`).join(' ')}]
                    </span>
                  )}
                  <span className="flex-1 text-slate-400">{tx.note}</span>
                  {tx.sourceFile && tx.sourceLine && (
                    <button
                      type="button"
                      onClick={() => jumpToSource(tx.sourceFile!, tx.sourceLine!)}
                      title="Jump to Python line in editor"
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-400 hover:bg-sky-600 hover:text-white"
                    >
                      {tx.sourceFile}:{tx.sourceLine}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-1">
            {events.length === 0 ? (
              <div className="py-4 text-center text-slate-500">
                No hardware events yet.
              </div>
            ) : (
              events.map((ev) => (
                <div
                  key={ev.id}
                  className={`flex items-start gap-2 rounded px-2 py-1 ${
                    ev.severity === 'error'
                      ? 'bg-rose-950/50 text-rose-300'
                      : ev.severity === 'warn'
                      ? 'bg-amber-950/40 text-amber-300'
                      : 'bg-slate-900/70 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] text-slate-500">
                    {(ev.simTimeMs / 1000).toFixed(3)}s
                  </span>
                  <span className="rounded bg-slate-800 px-1 text-[10px] uppercase text-slate-400">
                    {ev.category}
                  </span>
                  <span className="flex-1">{ev.message}</span>
                  {ev.sourceFile && ev.sourceLine && (
                    <button
                      type="button"
                      onClick={() => jumpToSource(ev.sourceFile!, ev.sourceLine!)}
                      title="Jump to Python line in editor"
                      className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-sky-400 hover:bg-sky-600 hover:text-white"
                    >
                      {ev.sourceFile}:{ev.sourceLine}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
