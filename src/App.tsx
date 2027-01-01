import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  Download,
  Flame,
  FolderOpen,
  GraduationCap,
  Layers,
  Moon,
  PanelRight,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  StepForward,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LIVE_PREVIEW_SNIPPET, type HardwareHotspot } from './content/learn101Content';
import { WORKBENCH_102_TOUR_STEPS, WORKBENCH_TOUR_STEPS } from './content/tourSteps';
import { downloadProjectAsMicrobitHex } from './export/microbitHexExport';
import {
  MAX_TOTAL_STARS,
  computeStreakSummary,
  countTotalStars,
} from './sim/progression/ProgressionEngine';
import { useSimulatorStore } from './store/useSimulatorStore';
import { Tooltip } from './ui/common/Tooltip';
import { IRRemoteAndConfigPanel } from './ui/dashboard/IRRemoteAndConfigPanel';
import { MaqueenLiteBoard } from './ui/dashboard/MaqueenLiteBoard';
import { MicrobitV2Board } from './ui/dashboard/MicrobitV2Board';
import { SensorControlPanel } from './ui/dashboard/SensorControlPanel';
import { ConsoleAndLogsPanel } from './ui/debugger/ConsoleAndLogsPanel';
import { PythonEditor } from './ui/editor/PythonEditor';
import { MissionCompanionBar } from './ui/mission/MissionCompanionBar';
import { CompatibilityModal } from './ui/modals/CompatibilityModal';
import { Learn101Modal } from './ui/modals/Learn101Modal';
import { MissionsModal } from './ui/modals/MissionsModal';
import { ProgressModal } from './ui/modals/ProgressModal';
import { SpotlightTour } from './ui/onboarding/SpotlightTour';
import { WelcomeModal } from './ui/onboarding/WelcomeModal';
import { ArenaViewport } from './ui/viewport/ArenaViewport';
import { parseDeepLinkSearch, type Learn101Tab } from './utils/urlDeepLink';

const STORAGE_KEY_WELCOME_HIDE = 'maqueen_sim_welcome_hide_v1';
const STORAGE_KEY_HW_PEEK_SEEN = 'maqueen_sim_hw_peek_seen_v1';

/** Missions that directly require micro:bit V2 buttons/LEDs, P0 switch, or the 21-key IR Remote. */
const BOARD_INTERACTIVE_MISSIONS = new Set([
  'microbit-buttons-music',
  'buzzer-and-speaker',
  'ir-remote-control',
  'maqueen-hardware-showcase',
]);

function readHideWelcomePref(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY_WELCOME_HIDE) === '1';
  } catch {
    return false;
  }
}

function writeHideWelcomePref(hide: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_WELCOME_HIDE, hide ? '1' : '0');
  } catch {
    // Ignore localStorage unavailability in restricted browsing modes
  }
}

function readHwPeekSeen(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY_HW_PEEK_SEEN) === '1';
  } catch {
    return false;
  }
}

function markHwPeekSeen(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_HW_PEEK_SEEN, '1');
  } catch {
    // Ignore localStorage unavailability
  }
}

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
  const uiTheme = useSimulatorStore((s) => s.uiTheme);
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
  const toggleUiTheme = useSimulatorStore((s) => s.toggleUiTheme);
  const setProjectName = useSimulatorStore((s) => s.setProjectName);
  const saveCurrentProject = useSimulatorStore((s) => s.saveCurrentProject);
  const loadSavedProject = useSimulatorStore((s) => s.loadSavedProject);
  const loadSnippetProject = useSimulatorStore((s) => s.loadSnippetProject);
  const applyDeepLink = useSimulatorStore((s) => s.applyDeepLink);
  const deepLinkNotice = useSimulatorStore((s) => s.deepLinkNotice);
  const clearDeepLinkNotice = useSimulatorStore((s) => s.clearDeepLinkNotice);
  const completedMissions = useSimulatorStore((s) => s.completedMissions);
  const progression = useSimulatorStore((s) => s.progression);
  const badgeNotice = useSimulatorStore((s) => s.badgeNotice);
  const clearBadgeNotice = useSimulatorStore((s) => s.clearBadgeNotice);
  const logSystemMessage = useSimulatorStore((s) => s.logSystemMessage);

  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [exportingHex, setExportingHex] = useState(false);

  // Modals & Guided Tours
  const [showMissions, setShowMissions] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [showCompat, setShowCompat] = useState(false);
  const [learn101Tab, setLearn101Tab] = useState<Learn101Tab | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [dontShowWelcome, setDontShowWelcome] = useState<boolean>(true);
  const [activeTour, setActiveTour] = useState<'101' | '102' | null>(null);

  // Calm 2-Pane Default + Smooth Dynamic-Resize Hardware Push-Drawer (nothing ever covered!)
  const [openMenu, setOpenMenu] = useState<'learn' | 'project' | null>(null);
  const [hardwareDrawerOpen, setHardwareDrawerOpen] = useState<boolean>(false);
  const [isPeekingHardware, setIsPeekingHardware] = useState<boolean>(false);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [rightTab, setRightTab] = useState<'hardware' | 'remote_config' | 'microbit_sensors'>(
    'hardware'
  );
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const peekDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekTriggeredRef = useRef<boolean>(false);

  const clearPeekTimers = useCallback(() => {
    if (peekDelayTimerRef.current) {
      clearTimeout(peekDelayTimerRef.current);
      peekDelayTimerRef.current = null;
    }
    if (peekCloseTimerRef.current) {
      clearTimeout(peekCloseTimerRef.current);
      peekCloseTimerRef.current = null;
    }
  }, []);

  const cancelAutoTuck = useCallback(() => {
    clearPeekTimers();
    setIsPeekingHardware(false);
  }, [clearPeekTimers]);

  const maybeAutoOpenHardwareForMission = useCallback(
    (missionId: string | undefined) => {
      if (!missionId || !BOARD_INTERACTIVE_MISSIONS.has(missionId)) return;
      cancelAutoTuck();
      if (missionId === 'ir-remote-control') {
        setRightTab('remote_config');
      } else {
        setRightTab('hardware');
      }
      setHardwareDrawerOpen(true);
    },
    [cancelAutoTuck]
  );

  const maybeAutoOpenHardwareForSnippet = useCallback(
    (spot: HardwareHotspot) => {
      const needsBoard =
        spot.board === 'microbit' ||
        spot.id === 'mq-buzzer' ||
        spot.id === 'mq-core-slot' ||
        spot.id === 'mq-ir-servos';
      if (!needsBoard) return;
      cancelAutoTuck();
      setRightTab('hardware');
      setHardwareDrawerOpen(true);
    },
    [cancelAutoTuck]
  );

  const showToastMsg = (text: string, tone: 'ok' | 'error' = 'ok', durationMs = 5000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), durationMs);
  };

  useEffect(() => {
    const parsed = parseDeepLinkSearch(window.location.search);
    if (parsed.hasAction || parsed.warnings.length > 0) {
      applyDeepLink(parsed);
    }
    initRuntime();

    const alreadyHidden = readHideWelcomePref();
    setDontShowWelcome(true);

    if (parsed.missionId) {
      maybeAutoOpenHardwareForMission(parsed.missionId);
    }

    if (parsed.learnTab) {
      setLearn101Tab(parsed.learnTab);
    } else if (parsed.openTour) {
      setHardwareDrawerOpen(true);
      setActiveTour('101');
    } else if (!parsed.hasAction && !alreadyHidden) {
      setShowWelcome(true);
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      clearPeekTimers();
    };
  }, [applyDeepLink, clearPeekTimers, initRuntime, maybeAutoOpenHardwareForMission]);

  // First-visit gentle "Peek & Tuck" once modals are closed (dynamically resizes panes; hover cancels tuck)
  const hardwareDrawerOpenRef = useRef(hardwareDrawerOpen);
  hardwareDrawerOpenRef.current = hardwareDrawerOpen;

  useEffect(() => {
    const anyOverlayOpen =
      showWelcome ||
      learn101Tab !== null ||
      activeTour !== null ||
      showMissions ||
      showProgress ||
      showCompat;

    if (anyOverlayOpen) {
      // Cancel pending delayed peek if user opened a modal before the 400ms timer fired
      if (peekDelayTimerRef.current) {
        clearPeekTimers();
        if (!readHwPeekSeen()) {
          peekTriggeredRef.current = false;
        }
      }
      return;
    }

    if (peekTriggeredRef.current || hardwareDrawerOpenRef.current || readHwPeekSeen()) {
      return;
    }

    peekTriggeredRef.current = true;
    peekDelayTimerRef.current = setTimeout(() => {
      peekDelayTimerRef.current = null;
      markHwPeekSeen();
      setIsPeekingHardware(true);
      setHardwareDrawerOpen(true);
      peekCloseTimerRef.current = setTimeout(() => {
        peekCloseTimerRef.current = null;
        setIsPeekingHardware(false);
        setHardwareDrawerOpen(false);
      }, 2600);
    }, 400);
  }, [
    activeTour,
    clearPeekTimers,
    learn101Tab,
    showCompat,
    showMissions,
    showProgress,
    showWelcome,
  ]);

  useEffect(() => {
    if (!deepLinkNotice) return;
    showToastMsg(deepLinkNotice, 'ok', 6000);
    logSystemMessage(`[Deep-Link] ${deepLinkNotice}`);
    clearDeepLinkNotice();
  }, [clearDeepLinkNotice, deepLinkNotice, logSystemMessage]);

  useEffect(() => {
    if (!badgeNotice) return;
    showToastMsg(badgeNotice, 'ok', 5500);
    logSystemMessage(`[Badge] ${badgeNotice}`);
    clearBadgeNotice();
  }, [badgeNotice, clearBadgeNotice, logSystemMessage]);

  // Close header dropdown menus on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const handleCloseWelcome = () => {
    writeHideWelcomePref(dontShowWelcome);
    setShowWelcome(false);
  };

  const handleOpenWelcomeManually = () => {
    setOpenMenu(null);
    setDontShowWelcome(readHideWelcomePref());
    setShowWelcome(true);
  };

  const handleWatchLivePreview = async () => {
    setOpenMenu(null);
    writeHideWelcomePref(dontShowWelcome);
    setShowWelcome(false);
    const res = await loadSnippetProject(LIVE_PREVIEW_SNIPPET.title, LIVE_PREVIEW_SNIPPET.code, {
      arenaId: LIVE_PREVIEW_SNIPPET.arenaId,
      autoRun: true,
    });
    const backupNote = res.backedUp
      ? ' (Your previous unsaved code was backed up under Project → Saved.)'
      : '';
    showToastMsg(
      `Running 5-second Live Preview — watch the 2D Arena & Hardware Dashboard!${backupNote}`,
      'ok',
      5500
    );
  };

  const simMs = snapshot?.simTimeMs ?? 0;
  const formattedTime = `${String(Math.floor(simMs / 60000)).padStart(2, '0')}:${String(
    Math.floor((simMs % 60000) / 1000)
  ).padStart(2, '0')}.${String(simMs % 1000).padStart(3, '0')}`;

  const handleSave = async () => {
    setOpenMenu(null);
    await saveCurrentProject();
    showToastMsg('Project saved locally in your browser!', 'ok', 3500);
  };

  const handleExportHex = async () => {
    setOpenMenu(null);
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
    running: { label: 'Running', cls: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35' },
    paused: { label: 'Paused', cls: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/35' },
    stopped: { label: 'Stopped', cls: 'bg-slate-800 text-slate-300' },
    error: { label: 'Error', cls: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/35' },
  }[status];

  const startTour = (which: '101' | '102') => {
    setOpenMenu(null);
    setShowWelcome(false);
    setLearn101Tab(null);
    cancelAutoTuck();
    // Ensure all panes referenced by the tour are visible
    setHardwareDrawerOpen(true);
    setConsoleCollapsed(false);
    setActiveTour(which);
  };

  const handleToggleHardwarePanel = () => {
    cancelAutoTuck();
    setHardwareDrawerOpen((v) => !v);
  };

  const totalStars = useMemo(() => countTotalStars(completedMissions), [completedMissions]);
  const streakSummary = useMemo(
    () => computeStreakSummary(progression.activeDays),
    [progression.activeDays]
  );

  // Peripheral live-activity dots for the tucked right-edge "Hardware" tab
  const mbLedsActive =
    (snapshot?.microbit.displayOn ?? false) &&
    (snapshot?.microbit.displayPixels.some((v) => v > 0) ?? false);
  const mqLightsActive =
    (snapshot?.maqueen.headlightLeft ?? 0) > 0 ||
    (snapshot?.maqueen.headlightRight ?? 0) > 0 ||
    (snapshot?.maqueen.rgbLeds.some(([r, g, b]) => r > 0 || g > 0 || b > 0) ?? false);
  const motorsActive =
    (snapshot?.maqueen.leftMotor.pwm ?? 0) > 0 || (snapshot?.maqueen.rightMotor.pwm ?? 0) > 0;
  const audioActive =
    (snapshot?.microbit.speakerActiveFreqHz ?? 0) > 0 ||
    (snapshot?.maqueen.buzzerFreqHz ?? 0) > 0;

  return (
    <div className="paper-canvas-surface flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Calm, Decluttered Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-slate-700 bg-slate-900 px-3 py-2">
        {/* Left: Brand + Editable Project Title */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="btn-on-solid flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white shadow-xs">
              <Cpu className="h-4 w-4" />
            </div>
            <div className="whitespace-nowrap">
              <h1 className="text-xs font-bold leading-tight tracking-tight text-slate-100">
                Maqueen Lite Digital Twin
              </h1>
              <p className="text-[10px] text-slate-400">micro:bit V2 · Maqueen 4.2</p>
            </div>
          </div>

          <Tooltip label="Rename your current MicroPython project">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              aria-label="Project name"
              className="hidden w-44 rounded-md border border-transparent bg-slate-950/70 px-2 py-1 text-xs font-medium text-slate-200 outline-none transition hover:border-slate-700 focus:border-sky-500 focus:bg-slate-900 2xl:block"
            />
          </Tooltip>
        </div>

        {/* Center: Primary Transport & Debugger Controls */}
        <div data-tour="transport" className="flex items-center gap-1.5">
          {status === 'running' ? (
            <Tooltip label="Pause program execution and freeze simulated time">
              <button
                type="button"
                onClick={pause}
                disabled={!sabEnabled}
                className="btn-on-solid flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
            </Tooltip>
          ) : status === 'paused' ? (
            <Tooltip label="Resume execution from the paused line">
              <button
                type="button"
                onClick={resume}
                className="btn-on-solid flex items-center gap-1 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
              >
                <Play className="h-3.5 w-3.5" />
                Resume
              </button>
            </Tooltip>
          ) : (
            <Tooltip label="Run main.py on the virtual BBC micro:bit V2 and Maqueen Lite">
              <button
                type="button"
                onClick={run}
                disabled={!workerReady}
                className="btn-on-solid flex items-center gap-1 rounded-md bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                Run
              </button>
            </Tooltip>
          )}

          <Tooltip
            label={
              status === 'paused'
                ? 'Execute the next Python line and pause again'
                : status === 'running'
                ? 'Pause at the next Python statement'
                : 'Start in Single-Step mode (pauses before line 1)'
            }
          >
            <button
              type="button"
              onClick={stepOnce}
              disabled={!workerReady || !sabEnabled}
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
            >
              <StepForward className="h-3.5 w-3.5 text-sky-400" />
              Step
            </button>
          </Tooltip>

          <Tooltip label="Stop the running program immediately (still runs finally: cleanup)">
            <button
              type="button"
              onClick={stop}
              disabled={status !== 'running' && status !== 'paused'}
              className="btn-on-solid flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          </Tooltip>

          <Tooltip label="Reset virtual hardware, clock, and robot back to start">
            <button
              type="button"
              onClick={reset}
              className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </Tooltip>

          <Tooltip label="Change simulation speed (0.25× slow-motion to 4× fast-forward)">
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
          </Tooltip>

          <Tooltip label="Simulated virtual clock (synced with sleep() and running_time())">
            <div className="hidden items-center gap-1 rounded-md border border-slate-800 bg-slate-950 px-2 py-1.5 font-mono text-xs text-slate-200 md:flex">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {formattedTime}
            </div>
          </Tooltip>

          <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
        </div>

        {/* Right: Consolidated Calm Navigation & Workspace Controls */}
        <div ref={menuContainerRef} data-tour="utilities" className="flex items-center gap-1.5">
          <Tooltip
            label={`Open Builder Progress: ${totalStars}/${MAX_TOTAL_STARS} stars · ${streakSummary.currentDailyStreak}-day kind streak (2 rest days/wk) · 10 badges`}
          >
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setShowProgress(true);
              }}
              aria-label="Open Builder Progress and Streaks"
              className="flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px]">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {totalStars}/{MAX_TOTAL_STARS}
              </span>
              {streakSummary.currentDailyStreak > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-emerald-400">
                  <Flame className="h-3 w-3" />
                  {streakSummary.currentDailyStreak}d
                </span>
              )}
            </button>
          </Tooltip>

          <Tooltip label="Browse 17 guided MicroPython missions & copy QR links">
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                setShowMissions(true);
              }}
              className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              Missions
            </button>
          </Tooltip>

          {/* Unified Learn ▾ Menu (101 Explorer, Tour 101, Tour 102, 5s Preview, Welcome Splash) */}
          <div className="relative">
            <Tooltip
              disabled={openMenu === 'learn'}
              label="Open Hardware 101 Explorer, Guided Tours (101 & 102), Live Preview or Welcome Splash"
            >
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'learn' ? null : 'learn'))}
                aria-expanded={openMenu === 'learn'}
                className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                  openMenu === 'learn'
                    ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                    : 'border-sky-500/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Learn
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>
            </Tooltip>

            {openMenu === 'learn' && (
              <div className="absolute right-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setLearn101Tab('microbit');
                  }}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-800"
                >
                  <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Hardware &amp; MicroPython 101 Explorer
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Interactive micro:bit V2 &amp; Maqueen Lite boards + cheat sheet
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => startTour('101')}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-800"
                >
                  <Compass className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Guided Tour 101 (6 Steps)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Quick 60-second spotlight overview of the main panes
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => startTour('102')}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-800"
                >
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Workbench 102: Power Tools Tour
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Deep dive into Charts, Pins, I2C, Arena Builder &amp; IR/Config
                    </div>
                  </div>
                </button>

                <div className="my-1 border-t border-slate-800" />

                <button
                  type="button"
                  onClick={() => void handleWatchLivePreview()}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-800"
                >
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Watch 5-Second Live Preview
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Watch Maqueen drive, glow RGB LEDs &amp; sweep Servo S1
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleOpenWelcomeManually}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
                >
                  <Cpu className="h-3.5 w-3.5 text-slate-400" />
                  Reopen Welcome Splash Screen
                </button>
              </div>
            )}
          </div>

          {/* Consolidated Project ▾ Menu (Save, Export .hex, Compatibility Matrix, Saved Projects) */}
          <div className="relative">
            <Tooltip
              disabled={openMenu === 'project'}
              label="Save locally, open Saved projects, export .hex for real micro:bit, or check Compatibility"
            >
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'project' ? null : 'project'))}
                aria-expanded={openMenu === 'project'}
                className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                  openMenu === 'project'
                    ? 'border-sky-500 bg-slate-800 text-slate-100'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
                Project
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>
            </Tooltip>

            {openMenu === 'project' && (
              <div className="absolute right-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  <Save className="h-4 w-4 text-sky-400" />
                  Save Project Locally
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportHex()}
                  disabled={exportingHex}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Download className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <div className="text-xs font-semibold text-emerald-300">
                      {exportingHex ? 'Packing .hex…' : 'Export .hex for Real micro:bit V2'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Bundles main.py, custom modules &amp; maqueen.py offline
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setShowCompat(true);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Hardware &amp; API Compatibility Matrix
                </button>

                <div className="my-1 border-t border-slate-800" />
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Saved Projects ({savedProjects.length})
                </div>
                {savedProjects.length === 0 ? (
                  <div className="px-3 py-1.5 text-[11px] text-slate-500">
                    No saved projects yet — click Save above to store your work locally.
                  </div>
                ) : (
                  <div className="max-h-44 overflow-y-auto">
                    {savedProjects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          loadSavedProject(p.id);
                          showToastMsg(`Opened saved project "${p.name}"`, 'ok', 3000);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-slate-300 transition hover:bg-slate-800 hover:text-slate-100"
                      >
                        <span className="truncate">{p.name}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {p.files.length}f
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <Tooltip
            label={
              hardwareDrawerOpen
                ? 'Tuck away the Hardware Dashboard so Code & Arena expand to full width'
                : 'Slide open the Maqueen Lite & BBC micro:bit V2 Hardware Dashboard side-by-side'
            }
          >
            <button
              type="button"
              onClick={handleToggleHardwarePanel}
              aria-label="Toggle Hardware Dashboard panel"
              aria-pressed={hardwareDrawerOpen}
              className={`rounded-md border p-1.5 transition ${
                hardwareDrawerOpen
                  ? 'border-sky-500/50 bg-sky-500/10 text-sky-400 hover:bg-sky-500/20'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </Tooltip>

          <Tooltip
            label={
              uiTheme === 'light'
                ? 'Switch to Night Lab (Dark theme)'
                : 'Switch to Paper Lab (Light theme)'
            }
          >
            <button
              type="button"
              onClick={toggleUiTheme}
              aria-label="Switch color theme"
              className="rounded-md border border-slate-700 bg-slate-950 p-1.5 text-slate-200 transition hover:bg-slate-800"
            >
              {uiTheme === 'light' ? (
                <Moon className="h-4 w-4 text-slate-300" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>
          </Tooltip>

          <Tooltip label={muted ? 'Unmute V2 speaker & Maqueen buzzer audio' : 'Mute simulator audio'}>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="rounded-md border border-slate-700 bg-slate-950 p-1.5 text-slate-200 transition hover:bg-slate-800"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Prominent floating toast anchored cleanly at bottom-right (never overlaps header or dropdowns) */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex max-w-lg items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-2xl backdrop-blur ${
            toast.tone === 'error'
              ? 'border-rose-500/50 bg-rose-950 text-rose-200'
              : 'border-emerald-500/40 bg-slate-900 text-emerald-300'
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

      {/* Dynamic-Resize Workbench: Code & Arena fluidly resize as the Hardware pane slides in/out (zero overlap!) */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* Pane 1: Mission Companion Strip (when active) + Multi-file Python Editor + Collapsible Console Drawer */}
        <section className="flex min-h-[420px] min-w-0 flex-col border-b border-slate-800 lg:min-h-0 lg:flex-[5] lg:border-b-0 lg:border-r">
          <MissionCompanionBar onNextMission={maybeAutoOpenHardwareForMission} />
          <div data-tour="editor" className="min-h-0 flex-[3] overflow-hidden">
            <PythonEditor />
          </div>
          <div
            data-tour="console"
            className={
              consoleCollapsed
                ? 'shrink-0 overflow-hidden'
                : 'min-h-0 flex-[2] overflow-hidden'
            }
          >
            <ConsoleAndLogsPanel
              collapsed={consoleCollapsed}
              onToggleCollapse={() => setConsoleCollapsed((v) => !v)}
            />
          </div>
        </section>

        {/* Pane 2: 2D Robot Driving Arena (dynamically resizes so nothing is ever covered!) */}
        <section
          data-tour="arena"
          className="flex min-h-[380px] min-w-0 flex-col border-b border-slate-800 lg:min-h-0 lg:flex-[7] lg:border-b-0"
        >
          <ArenaViewport />
        </section>

        {/* Docked Right-Edge Vertical Handle when Hardware Drawer is tucked away */}
        {!hardwareDrawerOpen && (
          <Tooltip
            label="Slide open the Maqueen Lite & BBC micro:bit V2 Hardware Dashboard side-by-side"
            placement="top"
          >
            <button
              type="button"
              onClick={() => {
                cancelAutoTuck();
                setHardwareDrawerOpen(true);
              }}
              aria-label="Open Hardware Dashboard drawer"
              className="fixed right-0 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-xl border border-r-0 border-slate-700 bg-slate-900/95 px-1.5 py-3 text-slate-200 shadow-lg backdrop-blur-xs transition hover:bg-slate-800 hover:pr-2"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-sky-400" />
              <span
                className="text-[10px] font-bold uppercase tracking-wider text-slate-300"
                style={{ writingMode: 'vertical-rl' }}
              >
                Hardware
              </span>
              {/* Live peripheral activity micro-dots */}
              <span className="flex flex-col items-center gap-1 pt-0.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition ${
                    mbLedsActive || mqLightsActive ? 'bg-rose-500' : 'bg-slate-700'
                  }`}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full transition ${
                    motorsActive ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full transition ${
                    audioActive ? 'bg-amber-500' : 'bg-slate-700'
                  }`}
                />
              </span>
            </button>
          </Tooltip>
        )}

        {/* Pane 3: Smooth Side-by-Side Push-Drawer (shrinks/expands width dynamically — never covers the Arena!) */}
        <aside
          data-tour={hardwareDrawerOpen ? 'dashboard' : undefined}
          aria-hidden={!hardwareDrawerOpen}
          onMouseEnter={() => {
            if (isPeekingHardware) cancelAutoTuck();
          }}
          onMouseDown={() => {
            if (isPeekingHardware) cancelAutoTuck();
          }}
          className={`shrink-0 overflow-hidden bg-slate-950 transition-[width,opacity] duration-300 ease-out ${
            hardwareDrawerOpen
              ? 'w-full border-t border-slate-800 opacity-100 lg:w-[356px] lg:border-l lg:border-t-0'
              : 'pointer-events-none h-0 w-0 border-0 opacity-0 lg:h-auto'
          }`}
        >
          <div className="flex h-full w-full flex-col gap-3 overflow-y-auto p-3 lg:w-[356px]">
            {isPeekingHardware && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-300">
                <span>
                  <strong>Hardware Panel:</strong> Hover to keep open, or let it tuck to the right edge.
                </span>
                <button
                  type="button"
                  onClick={cancelAutoTuck}
                  className="shrink-0 rounded border border-sky-500/40 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-sky-500/20"
                >
                  Keep
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-0.5 rounded-md border border-slate-800 bg-slate-900 p-0.5 text-[11px]">
                <Tooltip label="Live Maqueen Lite 4.2 motors, LEDs, buzzer, servos & micro:bit V2 board">
                  <button
                    type="button"
                    onClick={() => setRightTab('hardware')}
                    className={`rounded px-2 py-1 font-medium transition ${
                      rightTab === 'hardware'
                        ? 'btn-on-solid bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Hardware
                  </button>
                </Tooltip>
                <Tooltip label="21-key NEC IR remote & optional hardware / Gravity expansion config">
                  <button
                    type="button"
                    onClick={() => setRightTab('remote_config')}
                    className={`rounded px-2 py-1 font-medium transition ${
                      rightTab === 'remote_config'
                        ? 'btn-on-solid bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    IR &amp; Config
                  </button>
                </Tooltip>
                <Tooltip label="Simulate micro:bit V2 tilt, shake, compass, temperature, light, mic & radio">
                  <button
                    type="button"
                    onClick={() => setRightTab('microbit_sensors')}
                    className={`rounded px-2 py-1 font-medium transition ${
                      rightTab === 'microbit_sensors'
                        ? 'btn-on-solid bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    V2 Sensors
                  </button>
                </Tooltip>
              </div>

              <div className="flex items-center gap-1.5">
                <Tooltip
                  label={
                    sabEnabled
                      ? 'Engine healthy: Worker + SharedArrayBuffer active'
                      : 'Compatibility fallback mode active'
                  }
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      sabEnabled ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </Tooltip>

                <Tooltip label="Tuck Hardware panel back to the right edge for wider Code & Arena">
                  <button
                    type="button"
                    onClick={() => {
                      cancelAutoTuck();
                      setHardwareDrawerOpen(false);
                    }}
                    aria-label="Tuck Hardware drawer"
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Contextual prompt to launch Interactive Hardware & MicroPython 101 Explorer */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px]">
              <div className="flex min-w-0 items-center gap-1.5 text-slate-200">
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="truncate">New to these pins &amp; parts?</span>
              </div>
              <Tooltip label="Open the interactive clickable Hardware & MicroPython 101 guide">
                <button
                  type="button"
                  onClick={() => {
                    cancelAutoTuck();
                    setLearn101Tab(rightTab === 'microbit_sensors' ? 'microbit' : 'maqueen');
                  }}
                  className="btn-on-solid shrink-0 rounded-md bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white transition hover:opacity-90"
                >
                  Explore 101 →
                </button>
              </Tooltip>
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
          </div>
        </aside>
      </main>

      {showMissions && (
        <MissionsModal
          onClose={() => setShowMissions(false)}
          onNotify={(text, tone) => showToastMsg(text, tone, 4500)}
          onMissionLoaded={maybeAutoOpenHardwareForMission}
        />
      )}
      {showProgress && (
        <ProgressModal
          onClose={() => setShowProgress(false)}
          onNotify={(text, tone) => showToastMsg(text, tone, 5000)}
          onMissionLoaded={maybeAutoOpenHardwareForMission}
        />
      )}
      {showCompat && <CompatibilityModal onClose={() => setShowCompat(false)} />}
      {learn101Tab && (
        <Learn101Modal
          initialTab={learn101Tab}
          onClose={() => setLearn101Tab(null)}
          onStartTour={() => startTour('101')}
          onNotify={(text, tone) => showToastMsg(text, tone, 5500)}
          onSnippetLoaded={maybeAutoOpenHardwareForSnippet}
        />
      )}
      {showWelcome && (
        <WelcomeModal
          dontShowOnStartup={dontShowWelcome}
          onToggleDontShow={(next) => {
            setDontShowWelcome(next);
            writeHideWelcomePref(next);
          }}
          onOpenLearn101={() => {
            writeHideWelcomePref(dontShowWelcome);
            setShowWelcome(false);
            setLearn101Tab('microbit');
          }}
          onStartTour={() => {
            writeHideWelcomePref(dontShowWelcome);
            startTour('101');
          }}
          onClose={handleCloseWelcome}
        />
      )}
      {activeTour && (
        <SpotlightTour
          steps={activeTour === '102' ? WORKBENCH_102_TOUR_STEPS : WORKBENCH_TOUR_STEPS}
          tourLabel={activeTour === '102' ? 'Tour 102' : 'Tour 101'}
          onClose={() => setActiveTour(null)}
          onFinish={() =>
            showToastMsg(
              activeTour === '102'
                ? 'Workbench 102 Tour complete! Reopen anytime from Learn ▾.'
                : 'Guided Tour complete! Open Learn ▾ anytime for Hardware 101 or Workbench 102.',
              'ok',
              5000
            )
          }
        />
      )}
    </div>
  );
}

export default App;
