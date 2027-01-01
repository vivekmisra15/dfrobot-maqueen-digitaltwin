import { get, set } from 'idb-keyval';
import { create } from 'zustand';
import { AudioEngine } from '../audio/AudioEngine';
import { BUILTIN_SNIPPET_CODES } from '../content/learn101Content';
import {
  BUILTIN_CHALLENGE_CODES,
  getMissionChallenge,
} from '../content/missionChallenges';
import { GUIDED_MISSIONS, PHASE1_STARTER_PROJECTS } from '../content/starterProjects';
import {
  DEFAULT_HARDWARE_CONFIG,
  type GravityDeviceType,
  type HardwareConfig,
} from '../sim/hal/BoardProfiles';
import {
  createMissionRunAccumulator,
  evaluateMissionGoals,
  ingestMissionAudioCommand,
  ingestMissionSnapshot,
  type MissionRunAccumulator,
  type MissionVerificationResult,
} from '../sim/missions/MissionVerifier';
import type { PhysicsMode } from '../sim/physics/CalibrationProfiles';
import {
  computeStreakSummary,
  evaluateMilestoneBadges,
  normalizeActiveDays,
  recordActiveDay,
  sanitizeAndMergeProgressImport,
  type MissionCompletionRecord,
  type ProgressionData,
} from '../sim/progression/ProgressionEngine';
import {
  SAB_SLOTS,
  type ConsoleEntry,
  type ProjectFile,
  type RunStatus,
  type SensorSourceMode,
  type SimulationSnapshot,
} from '../sim/runtime/RuntimeProtocol';
import {
  ARENA_PRESETS,
  cloneSceneDefinition,
  getArenaPresetById,
  sanitizeSceneDefinition,
} from '../sim/world/presets';
import { WORLD_MUTATION_OP } from '../sim/world/WorldMutationBus';
import type { WorldObstacle, WorldSceneDefinition } from '../sim/world/WorldScene';
import type { LearningMode, ParsedDeepLink } from '../utils/urlDeepLink';
import { WorkerController } from '../worker/WorkerController';

const STORAGE_KEY_WORKSPACE = 'maqueen_sim_workspace_v1';
const STORAGE_KEY_SAVED_PROJECTS = 'maqueen_sim_saved_projects_v1';
const STORAGE_KEY_SAVED_ARENAS = 'maqueen_sim_saved_arenas_v1';
const STORAGE_KEY_MISSION_DRAFTS = 'maqueen_sim_mission_drafts_v1';
const STORAGE_KEY_COMPLETED_MISSIONS = 'maqueen_sim_completed_missions_v1';
const STORAGE_KEY_PROGRESSION = 'maqueen_sim_progression_v1';
const STORAGE_KEY_UI_THEME = 'maqueen_sim_theme_v1';
export const AUTO_BACKUP_PROJECT_ID = 'proj_auto_backup_draft';
export const AUTO_BACKUP_PROJECT_NAME = 'Auto-Backup: Previous Draft';

export type { MissionCompletionRecord, ProgressionData };

export type UiTheme = 'light' | 'dark';

function readInitialTheme(): UiTheme {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(STORAGE_KEY_UI_THEME) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDom(theme: UiTheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY_UI_THEME, theme);
    } catch {
      // Ignore storage errors
    }
  }
}

export interface SavedProject {
  id: string;
  name: string;
  updatedAt: number;
  files: ProjectFile[];
}

export interface SavedArena {
  id: string;
  name: string;
  updatedAt: number;
  scene: WorldSceneDefinition;
}

export type ArenaTool =
  | 'select'
  | 'paint_black'
  | 'paint_white'
  | 'add_rect'
  | 'add_circle'
  | 'move_start';

export interface SimulatorStoreState {
  // Project & Editor state
  projectName: string;
  files: ProjectFile[];
  activeFileName: string;
  savedProjects: SavedProject[];

  // Runtime state
  workerReady: boolean;
  sabEnabled: boolean;
  status: RunStatus;
  speedPercent: number;
  muted: boolean;
  snapshot: SimulationSnapshot | null;
  consoleEntries: ConsoleEntry[];
  errorMessage: string | null;
  highlightedSource: { file: string; line: number; seq: number } | null;
  activeMissionId: string | null;
  learningMode: LearningMode;
  hintsRevealedCount: number;
  missionDrafts: Record<string, ProjectFile[]>;
  completedMissions: Record<string, MissionCompletionRecord>;
  progression: ProgressionData;
  missionVerification: MissionVerificationResult | null;
  missionJustCompletedSeq: number;
  badgeNotice: string | null;
  deepLinkNotice: string | null;
  uiTheme: UiTheme;

  // Hardware Config, Arena, Builder & Maqueen interactive sensor test inputs
  hardwareConfig: HardwareConfig;
  arenaId: string;
  arenaScene: WorldSceneDefinition;
  arenaUndoStack: WorldSceneDefinition[];
  savedArenas: SavedArena[];
  arenaTool: ArenaTool;
  brushWidthMm: number;
  selectedObstacleIndex: number | null;
  physicsMode: PhysicsMode;
  sensorSourceMode: SensorSourceMode;
  showTrail: boolean;
  maqueenInputs: {
    lineLeft: 0 | 1;
    lineRight: 0 | 1;
    ultrasonicCm: number | null;
    expP0: number;
    expP1: number;
    expP2: number;
  };

  // Sensor UI mirrors (so sliders stay responsive even before first run)
  sensorValues: {
    accelX: number;
    accelY: number;
    accelZ: number;
    compassHeading: number;
    temperature: number;
    lightLevel: number;
    soundLevel: number;
  };

  // Actions
  initRuntime: () => void;
  run: () => void;
  pause: () => void;
  resume: () => void;
  stepOnce: () => void;
  stop: () => void;
  reset: () => void;
  setSpeed: (speedPercent: number) => void;
  toggleMute: () => void;
  toggleUiTheme: () => void;
  setUiTheme: (theme: UiTheme) => void;
  clearConsole: () => void;
  logSystemMessage: (text: string) => void;
  jumpToSource: (file: string, line: number) => void;

  // File & Project actions
  setProjectName: (name: string) => void;
  setActiveFile: (name: string) => void;
  updateFileContent: (name: string, content: string) => void;
  addFile: (name: string, initialContent?: string) => boolean;
  renameFile: (oldName: string, newName: string) => boolean;
  deleteFile: (name: string) => void;
  loadStarterProject: (starterId: string, autoRun?: boolean, mode?: LearningMode) => void;
  setLearningMode: (mode: LearningMode) => void;
  revealNextHint: () => void;
  resetMissionStarterCode: () => void;
  exitActiveMission: () => void;
  clearBadgeNotice: () => void;
  importProgressData: (raw: unknown) => Promise<{ ok: boolean; message: string }>;
  resetAllProgress: () => Promise<void>;
  loadSnippetProject: (
    title: string,
    code: string,
    options?: { arenaId?: string; autoRun?: boolean }
  ) => Promise<{ backedUp: boolean }>;
  applyDeepLink: (link: ParsedDeepLink) => void;
  clearDeepLinkNotice: () => void;
  saveCurrentProject: () => Promise<void>;
  loadSavedProject: (id: string) => void;
  deleteSavedProject: (id: string) => Promise<void>;

  // Hardware interaction actions
  setButton: (which: 'a' | 'b' | 'logo', pressed: boolean) => void;
  setPinTouch: (pin: 0 | 1 | 2, touched: boolean) => void;
  setSensorValue: (key: keyof SimulatorStoreState['sensorValues'], value: number) => void;
  triggerShake: () => void;
  injectRadio: (message: string) => void;

  // Maqueen Lite 4.2 hardware & test-input actions
  updateHardwareConfig: (patch: Partial<HardwareConfig>) => void;
  setExpansionDevice: (pin: 'p0' | 'p1' | 'p2', device: GravityDeviceType) => void;
  setExternalI2CEnabled: (enabled: boolean) => void;
  setLineSensor: (side: 'left' | 'right', value: 0 | 1) => void;
  setUltrasonicCm: (cm: number | null) => void;
  pressIrRemote: (code: number) => void;
  setExpansionInput: (pin: 0 | 1 | 2, value: number) => void;

  // Phase 3 & 4 Arena, Physics & Interactive Environment Builder actions
  setArenaId: (arenaId: string) => void;
  setPhysicsMode: (mode: PhysicsMode) => void;
  setSensorSourceMode: (mode: SensorSourceMode) => void;
  toggleShowTrail: () => void;
  resetRobotPose: () => void;

  setArenaTool: (tool: ArenaTool) => void;
  setBrushWidthMm: (widthMm: number) => void;
  setSelectedObstacleIndex: (index: number | null) => void;
  pushArenaUndoSnapshot: () => void;
  paintFloorSegment: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    widthMm: number,
    color: 0 | 255
  ) => void;
  addArenaObstacle: (
    kind: 'rect' | 'circle',
    x: number,
    y: number,
    widthOrRadius: number,
    height?: number
  ) => number;
  updateArenaObstacle: (
    index: number,
    x: number,
    y: number,
    widthOrRadius: number,
    height: number
  ) => void;
  deleteArenaObstacle: (index: number) => void;
  setArenaStartPose: (x: number, y: number, thetaRad: number) => void;
  clearArenaFloor: () => void;
  resetCurrentArena: () => void;
  undoArenaEdit: () => void;
  saveCustomArena: (name: string) => Promise<void>;
  loadSavedArena: (id: string) => void;
  deleteSavedArena: (id: string) => Promise<void>;
  importArenaScene: (scene: WorldSceneDefinition) => void;
}

let workerController: WorkerController | null = null;
const audioEngine = new AudioEngine();
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let draftPersistTimer: ReturnType<typeof setTimeout> | null = null;
let workspaceTouched = false;
let userEditedFilesAfterMount = false;
let pendingDeepLinkAutoRun = false;
let deepLinkOverrodeWorkspace = false;
let missionRunAcc: MissionRunAccumulator | null = null;
let missionPassedInCurrentRun = false;
let knownEarnedBadgeIds = new Set<string>();
let progressionHydrated = false;
let progressionResetBeforeHydrate = false;
let systemConsoleIdSeq = -1;

function mergeBadgeNotice(prev: string | null, next: string | null): string | null {
  if (!next) return prev;
  if (!prev) return next;
  return `${prev} · ${next}`;
}

function buildNextCompletedMissions(
  state: SimulatorStoreState,
  missionId: string
): Record<string, MissionCompletionRecord> {
  const prev = state.completedMissions[missionId];
  const isChallenge = state.learningMode === 'challenge';
  const bestMode: LearningMode =
    prev?.bestMode === 'challenge' || isChallenge ? 'challenge' : 'solution';
  const fewestHints = isChallenge
    ? prev && prev.bestMode === 'challenge'
      ? Math.min(prev.fewestHints, state.hintsRevealedCount)
      : state.hintsRevealedCount
    : prev?.fewestHints ?? 3;
  const passedRealistic =
    (prev?.passedRealistic ?? false) || state.physicsMode === 'realistic';
  return {
    ...state.completedMissions,
    [missionId]: {
      completedAt: Date.now(),
      bestMode,
      fewestHints,
      passedRealistic,
    },
  };
}

function computeBadgeIds(
  completedMissions: Record<string, MissionCompletionRecord>,
  progression: ProgressionData
): Set<string> {
  const streak = computeStreakSummary(progression.activeDays);
  const badges = evaluateMilestoneBadges(completedMissions, progression, streak);
  return new Set(badges.filter((b) => b.earned).map((b) => b.id));
}

function detectNewlyUnlockedBadges(
  completedMissions: Record<string, MissionCompletionRecord>,
  progression: ProgressionData
): string | null {
  const streak = computeStreakSummary(progression.activeDays);
  const badges = evaluateMilestoneBadges(completedMissions, progression, streak);
  const newlyEarned = badges.filter((b) => b.earned && !knownEarnedBadgeIds.has(b.id));
  for (const b of newlyEarned) {
    knownEarnedBadgeIds.add(b.id);
  }
  if (newlyEarned.length === 0) return null;
  if (newlyEarned.length === 1) {
    return `Badge Unlocked: ${newlyEarned[0].title}!`;
  }
  return `Badges Unlocked: ${newlyEarned.map((b) => b.title).join(', ')}!`;
}

function schedulePersistMissionDrafts(drafts: Record<string, ProjectFile[]>): void {
  if (draftPersistTimer) clearTimeout(draftPersistTimer);
  draftPersistTimer = setTimeout(() => {
    void set(STORAGE_KEY_MISSION_DRAFTS, drafts);
  }, 450);
}

function buildEmptyVerification(missionId: string | null): MissionVerificationResult | null {
  const challenge = getMissionChallenge(missionId);
  if (!challenge || !missionId) return null;
  return {
    missionId,
    goals: challenge.goals.map((g) => ({ id: g.id, label: g.label, passed: false })),
    passedCount: 0,
    totalCount: challenge.goals.length,
    allPassed: false,
    hadError: false,
  };
}

/**
 * Returns true if the given files represent genuine student edits (i.e. not an
 * unmodified built-in mission, Challenge starter scaffold, or Learn 101 snippet).
 */
export function isCustomWorkspaceFiles(files: ProjectFile[]): boolean {
  if (!Array.isArray(files) || files.length === 0) return false;
  if (files.length === 1 && files[0].name === 'main.py') {
    const trimmed = files[0].content.trim();
    if (!trimmed) return false;
    if (BUILTIN_SNIPPET_CODES.has(trimmed)) return false;
    if (BUILTIN_CHALLENGE_CODES.has(trimmed)) return false;
  }
  if (files.every((f) => BUILTIN_CHALLENGE_CODES.has(f.content.trim()))) {
    return false;
  }
  for (const mission of GUIDED_MISSIONS) {
    if (mission.files.length !== files.length) continue;
    const allMatch = mission.files.every(
      (mf, idx) =>
        mf.name === files[idx].name && mf.content.trim() === files[idx].content.trim()
    );
    if (allMatch) return false;
  }
  return true;
}

function upsertAutoBackup(existing: SavedProject[], files: ProjectFile[]): SavedProject[] {
  const entry: SavedProject = {
    id: AUTO_BACKUP_PROJECT_ID,
    name: AUTO_BACKUP_PROJECT_NAME,
    updatedAt: Date.now(),
    files: files.map((f) => ({ ...f })),
  };
  const filtered = existing.filter((p) => p.id !== AUTO_BACKUP_PROJECT_ID);
  return [entry, ...filtered];
}

// Ensure Vite HMR cleanly terminates any stale Web Worker when dev files update
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    workerController?.dispose();
    workerController = null;
  });
}

function nextCustomObstacleNum(obstacles: WorldObstacle[]): number {
  let maxNum = 0;
  for (const obs of obstacles) {
    const m = /^obs-custom-(\d+)$/.exec(obs.id);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

function schedulePersistWorkspace(
  projectName: string,
  files: ProjectFile[],
  activeFileName: string,
  hardwareConfig: HardwareConfig,
  arenaId: string,
  arenaScene: WorldSceneDefinition,
  physicsMode: PhysicsMode
): void {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const { activeMissionId, learningMode } = useSimulatorStore.getState();
    void set(STORAGE_KEY_WORKSPACE, {
      projectName,
      files,
      activeFileName,
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode,
      activeMissionId,
      learningMode,
    });
  }, 400);
}

const initialStarter =
  PHASE1_STARTER_PROJECTS.find((p) => p.id === 'square-drive-pattern') ??
  PHASE1_STARTER_PROJECTS[0];
const initialArenaId = initialStarter.recommendedArenaId ?? ARENA_PRESETS[0].id;
const initialArenaScene = getArenaPresetById(initialArenaId);

export const useSimulatorStore = create<SimulatorStoreState>((setState, getState) => ({
  projectName: initialStarter.title,
  files: initialStarter.files.map((f) => ({ ...f })),
  activeFileName: 'main.py',
  savedProjects: [],

  workerReady: false,
  sabEnabled: typeof SharedArrayBuffer !== 'undefined',
  status: 'idle',
  speedPercent: 100,
  muted: false,
  snapshot: null,
  consoleEntries: [],
  errorMessage: null,
  highlightedSource: null,
  activeMissionId: null,
  learningMode: 'challenge',
  hintsRevealedCount: 0,
  missionDrafts: {},
  completedMissions: {},
  progression: { activeDays: [], totalRuns: 0 },
  missionVerification: null,
  missionJustCompletedSeq: 0,
  badgeNotice: null,
  deepLinkNotice: null,
  uiTheme: readInitialTheme(),

  hardwareConfig: {
    ...DEFAULT_HARDWARE_CONFIG,
    expansion: { ...DEFAULT_HARDWARE_CONFIG.expansion },
  },
  arenaId: initialArenaId,
  arenaScene: initialArenaScene,
  arenaUndoStack: [],
  savedArenas: [],
  arenaTool: 'select',
  brushWidthMm: 22,
  selectedObstacleIndex: null,
  physicsMode: 'ideal',
  sensorSourceMode: 'live_arena',
  showTrail: true,
  maqueenInputs: {
    lineLeft: 1,
    lineRight: 1,
    ultrasonicCm: 35,
    expP0: 0,
    expP1: 0,
    expP2: 0,
  },

  sensorValues: {
    accelX: 0,
    accelY: 0,
    accelZ: -1024,
    compassHeading: -1,
    temperature: 21,
    lightLevel: 128,
    soundLevel: 0,
  },

  initRuntime: () => {
    if (workerController) return;

    const controller = new WorkerController({
      onReady: (sabEnabled) => {
        setState({ workerReady: true, sabEnabled });
        // Re-sync current UI sensor sliders, Maqueen inputs, hardware config, arena, and speed into Worker SAB
        const {
          sensorValues,
          speedPercent,
          hardwareConfig,
          maqueenInputs,
          arenaScene,
          physicsMode,
          sensorSourceMode,
        } = getState();
        controller.setHardwareConfig(hardwareConfig);
        controller.setArenaScene(arenaScene);
        controller.setPhysicsMode(physicsMode);
        controller.setSensorSourceMode(sensorSourceMode);
        controller.setSpeed(speedPercent);
        controller.setSensor(SAB_SLOTS.ACCEL_X, sensorValues.accelX);
        controller.setSensor(SAB_SLOTS.ACCEL_Y, sensorValues.accelY);
        controller.setSensor(SAB_SLOTS.ACCEL_Z, sensorValues.accelZ);
        // Leave COMPASS_HEADING at -1 by default so compass.heading() follows live arena robot heading
        controller.setSensor(SAB_SLOTS.COMPASS_HEADING, -1);
        controller.setSensor(SAB_SLOTS.TEMPERATURE, sensorValues.temperature);
        controller.setSensor(SAB_SLOTS.LIGHT_LEVEL, sensorValues.lightLevel);
        controller.setSensor(SAB_SLOTS.SOUND_LEVEL, sensorValues.soundLevel);
        controller.setSensor(SAB_SLOTS.MAQUEEN_LINE_LEFT, maqueenInputs.lineLeft);
        controller.setSensor(SAB_SLOTS.MAQUEEN_LINE_RIGHT, maqueenInputs.lineRight);
        controller.setSensor(
          SAB_SLOTS.MAQUEEN_ULTRASONIC_MM,
          maqueenInputs.ultrasonicCm === null ? -1 : Math.round(maqueenInputs.ultrasonicCm * 10)
        );
        controller.setSensor(SAB_SLOTS.EXP_P0_INPUT, maqueenInputs.expP0);
        controller.setSensor(SAB_SLOTS.EXP_P1_INPUT, maqueenInputs.expP1);
        controller.setSensor(SAB_SLOTS.EXP_P2_INPUT, maqueenInputs.expP2);

        if (pendingDeepLinkAutoRun) {
          pendingDeepLinkAutoRun = false;
          getState().run();
        }
      },
      onSnapshot: (snapshot) => {
        const state = getState();
        if (!state.activeMissionId || !missionRunAcc) {
          setState({ snapshot });
          return;
        }
        const challenge = getMissionChallenge(state.activeMissionId);
        if (!challenge) {
          setState({ snapshot });
          return;
        }
        ingestMissionSnapshot(missionRunAcc, snapshot, state.consoleEntries);
        const result = evaluateMissionGoals(
          state.activeMissionId,
          challenge.goals,
          missionRunAcc,
          snapshot
        );
        if (result.allPassed && !missionPassedInCurrentRun) {
          missionPassedInCurrentRun = true;
          const nextCompleted = buildNextCompletedMissions(state, state.activeMissionId);
          const unlockedMsg = progressionHydrated
            ? detectNewlyUnlockedBadges(nextCompleted, state.progression)
            : null;
          setState({
            snapshot,
            missionVerification: result,
            completedMissions: nextCompleted,
            missionJustCompletedSeq: state.missionJustCompletedSeq + 1,
            ...(unlockedMsg ? { badgeNotice: mergeBadgeNotice(state.badgeNotice, unlockedMsg) } : {}),
          });
          if (progressionHydrated) {
            void set(STORAGE_KEY_COMPLETED_MISSIONS, nextCompleted);
          }
        } else {
          setState({ snapshot, missionVerification: result });
        }
      },
      onConsole: (entries) => {
        setState((state) => ({
          consoleEntries: [...state.consoleEntries, ...entries].slice(-500),
        }));
        const state = getState();
        if (state.activeMissionId && missionRunAcc && state.snapshot) {
          const challenge = getMissionChallenge(state.activeMissionId);
          if (challenge) {
            ingestMissionSnapshot(missionRunAcc, state.snapshot, state.consoleEntries);
            const result = evaluateMissionGoals(
              state.activeMissionId,
              challenge.goals,
              missionRunAcc,
              state.snapshot
            );
            if (result.allPassed && !missionPassedInCurrentRun) {
              missionPassedInCurrentRun = true;
              const nextCompleted = buildNextCompletedMissions(state, state.activeMissionId);
              const unlockedMsg = progressionHydrated
                ? detectNewlyUnlockedBadges(nextCompleted, state.progression)
                : null;
              setState({
                missionVerification: result,
                completedMissions: nextCompleted,
                missionJustCompletedSeq: state.missionJustCompletedSeq + 1,
                ...(unlockedMsg
                  ? { badgeNotice: mergeBadgeNotice(state.badgeNotice, unlockedMsg) }
                  : {}),
              });
              if (progressionHydrated) {
                void set(STORAGE_KEY_COMPLETED_MISSIONS, nextCompleted);
              }
            } else {
              setState({ missionVerification: result });
            }
          }
        }
      },
      onAudio: (command) => {
        audioEngine.handleCommand(command);
        if (!missionRunAcc) return;
        ingestMissionAudioCommand(missionRunAcc, command);
        const state = getState();
        if (state.activeMissionId && state.snapshot) {
          const challenge = getMissionChallenge(state.activeMissionId);
          if (challenge) {
            const result = evaluateMissionGoals(
              state.activeMissionId,
              challenge.goals,
              missionRunAcc,
              state.snapshot
            );
            if (result.allPassed && !missionPassedInCurrentRun) {
              missionPassedInCurrentRun = true;
              const nextCompleted = buildNextCompletedMissions(state, state.activeMissionId);
              const unlockedMsg = progressionHydrated
                ? detectNewlyUnlockedBadges(nextCompleted, state.progression)
                : null;
              setState({
                missionVerification: result,
                completedMissions: nextCompleted,
                missionJustCompletedSeq: state.missionJustCompletedSeq + 1,
                ...(unlockedMsg
                  ? { badgeNotice: mergeBadgeNotice(state.badgeNotice, unlockedMsg) }
                  : {}),
              });
              if (progressionHydrated) {
                void set(STORAGE_KEY_COMPLETED_MISSIONS, nextCompleted);
              }
            } else if (result.passedCount !== state.missionVerification?.passedCount) {
              setState({ missionVerification: result });
            }
          }
        }
      },
      onStatus: (status, errorMessage) => {
        if (status !== 'running' && status !== 'paused') {
          audioEngine.stopAll();
        }
        setState({
          status,
          errorMessage: errorMessage ?? null,
        });
      },
    });
    workerController = controller;

    // Load persisted workspace & saved projects from IndexedDB
    void (async () => {
      try {
        const ws = await get<{
          projectName: string;
          files: ProjectFile[];
          activeFileName: string;
          hardwareConfig?: HardwareConfig;
          arenaId?: string;
          arenaScene?: WorldSceneDefinition;
          physicsMode?: PhysicsMode;
          activeMissionId?: string | null;
          learningMode?: LearningMode;
        }>(STORAGE_KEY_WORKSPACE);
        if (!workspaceTouched && ws && Array.isArray(ws.files) && ws.files.length > 0) {
          const hydratedConfig = ws.hardwareConfig
            ? {
                ...DEFAULT_HARDWARE_CONFIG,
                ...ws.hardwareConfig,
                expansion: {
                  ...DEFAULT_HARDWARE_CONFIG.expansion,
                  ...(ws.hardwareConfig.expansion ?? {}),
                },
              }
            : getState().hardwareConfig;
          const hydratedArenaId = ws.arenaId || getState().arenaId;
          const sanitizedWsScene = sanitizeSceneDefinition(ws.arenaScene);
          const hydratedScene = sanitizedWsScene ?? getArenaPresetById(hydratedArenaId);
          const hydratedPhysicsMode: PhysicsMode =
            ws.physicsMode === 'realistic' ? 'realistic' : 'ideal';
          const hydratedMissionId =
            ws.activeMissionId && getMissionChallenge(ws.activeMissionId)
              ? ws.activeMissionId
              : null;
          const hydratedLearningMode: LearningMode =
            ws.learningMode === 'solution' ? 'solution' : 'challenge';
          setState({
            projectName: ws.projectName || 'My Project',
            files: ws.files,
            activeFileName: ws.files.some((f) => f.name === ws.activeFileName)
              ? ws.activeFileName
              : ws.files[0].name,
            activeMissionId: hydratedMissionId,
            learningMode: hydratedLearningMode,
            missionVerification: buildEmptyVerification(hydratedMissionId),
            hardwareConfig: hydratedConfig,
            arenaId: hydratedArenaId,
            arenaScene: hydratedScene,
            physicsMode: hydratedPhysicsMode,
          });
          controller.setHardwareConfig(hydratedConfig);
          controller.setArenaScene(hydratedScene);
          controller.setPhysicsMode(hydratedPhysicsMode);
        }
        const saved = await get<SavedProject[]>(STORAGE_KEY_SAVED_PROJECTS);
        let hydratedSaved: SavedProject[] = Array.isArray(saved) ? saved : [];
        if (
          deepLinkOverrodeWorkspace &&
          ws &&
          Array.isArray(ws.files) &&
          isCustomWorkspaceFiles(ws.files)
        ) {
          hydratedSaved = upsertAutoBackup(hydratedSaved, ws.files);
          await set(STORAGE_KEY_SAVED_PROJECTS, hydratedSaved);
          const prevNotice = getState().deepLinkNotice;
          const backupSuffix = 'Your previous unsaved code was backed up under Saved.';
          setState({
            deepLinkNotice: prevNotice ? `${prevNotice} ${backupSuffix}` : backupSuffix,
          });
        }
        if (hydratedSaved.length > 0) {
          setState({ savedProjects: hydratedSaved });
        }
        const savedArenas = await get<SavedArena[]>(STORAGE_KEY_SAVED_ARENAS);
        if (Array.isArray(savedArenas)) {
          const cleanArenas = savedArenas
            .map((entry) => {
              const clean = sanitizeSceneDefinition(entry?.scene);
              if (!clean) return null;
              return {
                id: entry.id || clean.id,
                name: entry.name || clean.name,
                updatedAt: entry.updatedAt || Date.now(),
                scene: clean,
              };
            })
            .filter((x): x is SavedArena => x !== null);
          setState({ savedArenas: cleanArenas });
        }
        const savedDrafts = await get<Record<string, ProjectFile[]>>(STORAGE_KEY_MISSION_DRAFTS);
        if (savedDrafts && typeof savedDrafts === 'object') {
          const cur = getState();
          // If deep-link loaded a Challenge mission before IndexedDB drafts finished hydrating,
          // restore the student's existing Challenge draft cleanly so refreshing never clobbers edits!
          if (
            deepLinkOverrodeWorkspace &&
            !userEditedFilesAfterMount &&
            cur.activeMissionId &&
            cur.learningMode === 'challenge' &&
            Array.isArray(savedDrafts[cur.activeMissionId]) &&
            savedDrafts[cur.activeMissionId].length > 0
          ) {
            const restored = savedDrafts[cur.activeMissionId].map((f) => ({ ...f }));
            setState({
              missionDrafts: savedDrafts,
              files: restored,
              activeFileName: restored[0].name,
            });
          } else {
            setState({ missionDrafts: savedDrafts });
          }
        }
        if (!progressionResetBeforeHydrate) {
          const savedCompleted = await get<Record<string, MissionCompletionRecord>>(
            STORAGE_KEY_COMPLETED_MISSIONS
          );
          const hydratedCompleted =
            savedCompleted && typeof savedCompleted === 'object' ? savedCompleted : {};
          const savedProg = await get<ProgressionData>(STORAGE_KEY_PROGRESSION);
          const hydratedProg: ProgressionData =
            savedProg && typeof savedProg === 'object'
              ? {
                  activeDays: normalizeActiveDays(
                    Array.isArray(savedProg.activeDays) ? savedProg.activeDays : []
                  ),
                  totalRuns:
                    typeof savedProg.totalRuns === 'number' && Number.isFinite(savedProg.totalRuns)
                      ? Math.max(0, Math.floor(savedProg.totalRuns))
                      : 0,
                }
              : { activeDays: [], totalRuns: 0 };

          // Seed knownEarnedBadgeIds silently from persisted baseline so startup never fires false toasts
          knownEarnedBadgeIds = computeBadgeIds(hydratedCompleted, hydratedProg);

          // Non-destructively merge any pre-hydrate runs/completions (e.g. ?autorun=1) with hydrated DB
          const cur = getState();
          const hadPreHydrateActivity =
            cur.progression.totalRuns > 0 ||
            cur.progression.activeDays.length > 0 ||
            Object.keys(cur.completedMissions).length > 0;

          let finalCompleted = hydratedCompleted;
          let finalProg = hydratedProg;
          if (hadPreHydrateActivity) {
            const merged = sanitizeAndMergeProgressImport(
              {
                schemaVersion: 1,
                completedMissions: cur.completedMissions,
                progression: cur.progression,
              },
              hydratedCompleted,
              hydratedProg
            );
            if (merged) {
              finalCompleted = merged.completedMissions;
              finalProg = {
                activeDays: merged.progression.activeDays,
                totalRuns: hydratedProg.totalRuns + cur.progression.totalRuns,
              };
            }
          }

          progressionHydrated = true;
          const unlockedMsg = hadPreHydrateActivity
            ? detectNewlyUnlockedBadges(finalCompleted, finalProg)
            : null;
          setState({
            completedMissions: finalCompleted,
            progression: finalProg,
            ...(unlockedMsg ? { badgeNotice: mergeBadgeNotice(cur.badgeNotice, unlockedMsg) } : {}),
          });
          if (hadPreHydrateActivity) {
            void set(STORAGE_KEY_COMPLETED_MISSIONS, finalCompleted);
            void set(STORAGE_KEY_PROGRESSION, finalProg);
          }
        } else {
          progressionHydrated = true;
        }
      } catch {
        // Ignore IndexedDB unavailability in private/restricted modes
        progressionHydrated = true;
      }
    })();
  },

  run: () => {
    audioEngine.unlock();
    const state = getState();
    const {
      files,
      speedPercent,
      hardwareConfig,
      arenaScene,
      physicsMode,
      sensorSourceMode,
      activeMissionId,
    } = state;
    const nextProg = recordActiveDay(state.progression);
    const unlockedMsg = progressionHydrated
      ? detectNewlyUnlockedBadges(state.completedMissions, nextProg)
      : null;
    if (progressionHydrated) {
      void set(STORAGE_KEY_PROGRESSION, nextProg);
    }

    missionPassedInCurrentRun = false;
    missionRunAcc = activeMissionId ? createMissionRunAccumulator(files) : null;
    setState({
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
      missionVerification: buildEmptyVerification(activeMissionId),
      progression: nextProg,
      ...(unlockedMsg ? { badgeNotice: mergeBadgeNotice(state.badgeNotice, unlockedMsg) } : {}),
    });
    workerController?.run(
      files,
      'main.py',
      speedPercent,
      hardwareConfig,
      cloneSceneDefinition(arenaScene),
      physicsMode,
      sensorSourceMode
    );
  },

  pause: () => {
    audioEngine.stopAll();
    workerController?.pause();
  },

  resume: () => {
    audioEngine.unlock();
    workerController?.resume();
  },

  stepOnce: () => {
    audioEngine.unlock();
    const state = getState();
    const {
      status,
      files,
      speedPercent,
      hardwareConfig,
      arenaScene,
      physicsMode,
      sensorSourceMode,
      activeMissionId,
    } = state;
    if (status === 'paused' || status === 'running') {
      workerController?.stepOnce();
      return;
    }
    // Start fresh in single-step mode (pauses before executing the first line of main.py!)
    const nextProg = recordActiveDay(state.progression);
    const unlockedMsg = progressionHydrated
      ? detectNewlyUnlockedBadges(state.completedMissions, nextProg)
      : null;
    if (progressionHydrated) {
      void set(STORAGE_KEY_PROGRESSION, nextProg);
    }

    missionPassedInCurrentRun = false;
    missionRunAcc = activeMissionId ? createMissionRunAccumulator(files) : null;
    setState({
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
      missionVerification: buildEmptyVerification(activeMissionId),
      progression: nextProg,
      ...(unlockedMsg ? { badgeNotice: mergeBadgeNotice(state.badgeNotice, unlockedMsg) } : {}),
    });
    workerController?.run(
      files,
      'main.py',
      speedPercent,
      hardwareConfig,
      cloneSceneDefinition(arenaScene),
      physicsMode,
      sensorSourceMode,
      true
    );
  },

  stop: () => {
    audioEngine.stopAll();
    workerController?.stop();
  },

  reset: () => {
    audioEngine.stopAll();
    missionRunAcc = null;
    missionPassedInCurrentRun = false;
    const activeMissionId = getState().activeMissionId;
    setState({
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
      missionVerification: buildEmptyVerification(activeMissionId),
      maqueenInputs: {
        lineLeft: 1,
        lineRight: 1,
        ultrasonicCm: 35,
        expP0: 0,
        expP1: 0,
        expP2: 0,
      },
      sensorValues: {
        accelX: 0,
        accelY: 0,
        accelZ: -1024,
        compassHeading: -1,
        temperature: 21,
        lightLevel: 128,
        soundLevel: 0,
      },
    });
    const s = getState();
    workerController?.reset({
      speedPercent: s.speedPercent,
      hardwareConfig: s.hardwareConfig,
      physicsMode: s.physicsMode,
      sensorSourceMode: s.sensorSourceMode,
    });
  },

  setSpeed: (speedPercent) => {
    setState({ speedPercent });
    workerController?.setSpeed(speedPercent);
  },

  toggleMute: () => {
    const next = !getState().muted;
    audioEngine.setMuted(next);
    setState({ muted: next });
  },

  toggleUiTheme: () => {
    const next: UiTheme = getState().uiTheme === 'light' ? 'dark' : 'light';
    applyThemeToDom(next);
    setState({ uiTheme: next });
  },

  setUiTheme: (theme) => {
    applyThemeToDom(theme);
    setState({ uiTheme: theme });
  },

  clearConsole: () => {
    setState({ consoleEntries: [] });
  },

  logSystemMessage: (text) => {
    setState((state) => {
      const nextId = systemConsoleIdSeq--;
      const simTimeMs = state.snapshot?.simTimeMs ?? 0;
      return {
        consoleEntries: [
          ...state.consoleEntries,
          { id: nextId, stream: 'system' as const, text, simTimeMs },
        ].slice(-500),
      };
    });
  },

  jumpToSource: (file, line) => {
    const clean = file.replace(/^\/+/, '');
    const exists = getState().files.some((f) => f.name === clean);
    if (exists && getState().activeFileName !== clean) {
      setState({ activeFileName: clean });
    }
    setState((s) => ({
      highlightedSource: {
        file: clean,
        line: Math.max(1, line),
        seq: (s.highlightedSource?.seq ?? 0) + 1,
      },
    }));
  },

  setProjectName: (projectName) => {
    workspaceTouched = true;
    setState({ projectName });
    const { files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode);
  },

  setActiveFile: (activeFileName) => {
    workspaceTouched = true;
    setState({ activeFileName });
    const { projectName, files, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode);
  },

  updateFileContent: (name, content) => {
    workspaceTouched = true;
    userEditedFilesAfterMount = true;
    const prev = getState();
    const files = prev.files.map((f) => (f.name === name ? { ...f, content } : f));
    if (prev.activeMissionId && prev.learningMode === 'challenge') {
      const nextDrafts = {
        ...prev.missionDrafts,
        [prev.activeMissionId]: files.map((f) => ({ ...f })),
      };
      setState({ files, missionDrafts: nextDrafts });
      schedulePersistMissionDrafts(nextDrafts);
    } else {
      setState({ files });
    }
    const { projectName, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode);
  },

  addFile: (rawName, initialContent = '# Custom MicroPython helper module\n\n') => {
    workspaceTouched = true;
    let clean = rawName.trim().replace(/^\/+/, '');
    if (!clean) return false;
    if (!clean.endsWith('.py')) clean += '.py';
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*\.py$/.test(clean)) return false;

    const prev = getState();
    if (prev.files.some((f) => f.name === clean)) return false;

    const files = [...prev.files, { name: clean, content: initialContent }];
    if (prev.activeMissionId && prev.learningMode === 'challenge') {
      const nextDrafts = {
        ...prev.missionDrafts,
        [prev.activeMissionId]: files.map((f) => ({ ...f })),
      };
      setState({ files, activeFileName: clean, missionDrafts: nextDrafts });
      schedulePersistMissionDrafts(nextDrafts);
    } else {
      setState({ files, activeFileName: clean });
    }
    const { projectName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, clean, hardwareConfig, arenaId, arenaScene, physicsMode);
    return true;
  },

  renameFile: (oldName, rawNewName) => {
    workspaceTouched = true;
    if (oldName === 'main.py') return false;
    let clean = rawNewName.trim().replace(/^\/+/, '');
    if (!clean.endsWith('.py')) clean += '.py';
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*\.py$/.test(clean)) return false;
    const prev = getState();
    if (prev.files.some((f) => f.name === clean)) return false;

    const files = prev.files.map((f) => (f.name === oldName ? { ...f, name: clean } : f));
    const activeFileName = prev.activeFileName === oldName ? clean : prev.activeFileName;
    if (prev.activeMissionId && prev.learningMode === 'challenge') {
      const nextDrafts = {
        ...prev.missionDrafts,
        [prev.activeMissionId]: files.map((f) => ({ ...f })),
      };
      setState({ files, activeFileName, missionDrafts: nextDrafts });
      schedulePersistMissionDrafts(nextDrafts);
    } else {
      setState({ files, activeFileName });
    }
    const { projectName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode);
    return true;
  },

  deleteFile: (name) => {
    workspaceTouched = true;
    if (name === 'main.py') return;
    const prev = getState();
    const files = prev.files.filter((f) => f.name !== name);
    const activeFileName = prev.activeFileName === name ? 'main.py' : prev.activeFileName;
    if (prev.activeMissionId && prev.learningMode === 'challenge') {
      const nextDrafts = {
        ...prev.missionDrafts,
        [prev.activeMissionId]: files.map((f) => ({ ...f })),
      };
      setState({ files, activeFileName, missionDrafts: nextDrafts });
      schedulePersistMissionDrafts(nextDrafts);
    } else {
      setState({ files, activeFileName });
    }
    const { projectName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene, physicsMode);
  },

  loadStarterProject: (starterId, autoRun = false, mode: LearningMode = 'challenge') => {
    workspaceTouched = true;
    const starter = PHASE1_STARTER_PROJECTS.find((s) => s.id === starterId);
    if (!starter) return;

    const challenge = getMissionChallenge(starterId);
    const existingDraft = getState().missionDrafts[starterId];
    const sourceFiles =
      mode === 'challenge' && challenge
        ? existingDraft && existingDraft.length > 0
          ? existingDraft
          : challenge.challengeFiles
        : starter.files;
    const files = sourceFiles.map((f) => ({ ...f }));

    const nextArenaId = starter.recommendedArenaId ?? getState().arenaId;
    const nextScene = starter.recommendedArenaId
      ? getArenaPresetById(nextArenaId)
      : getState().arenaScene;
    const nextSensorSource: SensorSourceMode = starter.recommendedArenaId
      ? 'live_arena'
      : getState().sensorSourceMode;

    missionRunAcc = null;
    missionPassedInCurrentRun = false;

    setState({
      projectName: starter.title,
      files,
      activeFileName: files[0].name,
      activeMissionId: starter.id,
      learningMode: mode,
      hintsRevealedCount: 0,
      missionVerification: buildEmptyVerification(starter.id),
      arenaId: nextArenaId,
      arenaScene: nextScene,
      arenaUndoStack: starter.recommendedArenaId ? [] : getState().arenaUndoStack,
      selectedObstacleIndex: null,
      sensorSourceMode: nextSensorSource,
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
    });
    if (autoRun) {
      if (starter.recommendedArenaId) {
        workerController?.setSensorSourceMode('live_arena');
      }
      getState().run();
    } else if (starter.recommendedArenaId) {
      workerController?.setArenaScene(nextScene);
      workerController?.setSensorSourceMode('live_arena');
      getState().stop();
    } else {
      getState().stop();
    }
    const { hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(starter.title, files, files[0].name, hardwareConfig, nextArenaId, nextScene, physicsMode);
  },

  setLearningMode: (mode) => {
    const state = getState();
    if (!state.activeMissionId || state.learningMode === mode) {
      setState({ learningMode: mode });
      return;
    }
    const mission = GUIDED_MISSIONS.find((m) => m.id === state.activeMissionId);
    const challenge = getMissionChallenge(state.activeMissionId);
    if (!mission || !challenge) return;

    getState().stop();
    missionRunAcc = null;
    missionPassedInCurrentRun = false;

    let nextDrafts = state.missionDrafts;
    if (state.learningMode === 'challenge' && mode === 'solution') {
      // Snapshot student's Challenge code safely before revealing full Solution!
      nextDrafts = {
        ...state.missionDrafts,
        [state.activeMissionId]: state.files.map((f) => ({ ...f })),
      };
      schedulePersistMissionDrafts(nextDrafts);
    }

    const targetFiles =
      mode === 'solution'
        ? mission.files.map((f) => ({ ...f }))
        : (nextDrafts[state.activeMissionId] ?? challenge.challengeFiles).map((f) => ({ ...f }));

    setState({
      learningMode: mode,
      missionDrafts: nextDrafts,
      files: targetFiles,
      activeFileName: targetFiles[0]?.name ?? 'main.py',
      missionVerification: buildEmptyVerification(state.activeMissionId),
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
    });
    const { projectName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(
      projectName,
      targetFiles,
      targetFiles[0]?.name ?? 'main.py',
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode
    );
  },

  revealNextHint: () => {
    setState((s) => ({
      hintsRevealedCount: Math.min(3, s.hintsRevealedCount + 1),
    }));
  },

  resetMissionStarterCode: () => {
    const state = getState();
    if (!state.activeMissionId) return;
    const challenge = getMissionChallenge(state.activeMissionId);
    if (!challenge) return;

    getState().stop();
    missionRunAcc = null;
    missionPassedInCurrentRun = false;

    const nextDrafts = { ...state.missionDrafts };
    delete nextDrafts[state.activeMissionId];
    schedulePersistMissionDrafts(nextDrafts);

    const files = challenge.challengeFiles.map((f) => ({ ...f }));
    setState({
      learningMode: 'challenge',
      missionDrafts: nextDrafts,
      files,
      activeFileName: files[0]?.name ?? 'main.py',
      missionVerification: buildEmptyVerification(state.activeMissionId),
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
    });
    const { projectName, hardwareConfig, arenaId, arenaScene, physicsMode } = getState();
    schedulePersistWorkspace(
      projectName,
      files,
      files[0]?.name ?? 'main.py',
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode
    );
  },

  exitActiveMission: () => {
    missionRunAcc = null;
    missionPassedInCurrentRun = false;
    setState({
      activeMissionId: null,
      missionVerification: null,
      hintsRevealedCount: 0,
    });
    const {
      projectName,
      files,
      activeFileName,
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode,
    } = getState();
    schedulePersistWorkspace(
      projectName,
      files,
      activeFileName,
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode
    );
  },

  clearBadgeNotice: () => {
    setState({ badgeNotice: null });
  },

  importProgressData: async (raw) => {
    const state = getState();
    const merged = sanitizeAndMergeProgressImport(
      raw,
      state.completedMissions,
      state.progression
    );
    if (!merged) {
      return {
        ok: false,
        message: 'Invalid progress file (expected a valid maqueen-progress.json v1 export).',
      };
    }
    progressionHydrated = true;
    knownEarnedBadgeIds = computeBadgeIds(merged.completedMissions, merged.progression);
    setState({
      completedMissions: merged.completedMissions,
      progression: merged.progression,
    });
    try {
      await set(STORAGE_KEY_COMPLETED_MISSIONS, merged.completedMissions);
      await set(STORAGE_KEY_PROGRESSION, merged.progression);
    } catch {
      // Ignore IndexedDB unavailability
    }
    return {
      ok: true,
      message: `Merged ${merged.importedMissionsCount} mission record(s) and ${merged.importedDaysCount} active day(s)!`,
    };
  },

  resetAllProgress: async () => {
    progressionResetBeforeHydrate = true;
    progressionHydrated = true;
    knownEarnedBadgeIds = new Set<string>();
    const emptyProg: ProgressionData = { activeDays: [], totalRuns: 0 };
    setState({
      completedMissions: {},
      progression: emptyProg,
      badgeNotice: null,
    });
    try {
      await set(STORAGE_KEY_COMPLETED_MISSIONS, {});
      await set(STORAGE_KEY_PROGRESSION, emptyProg);
    } catch {
      // Ignore IndexedDB unavailability
    }
  },

  loadSnippetProject: async (title, code, options) => {
    workspaceTouched = true;
    const prevFiles = getState().files;
    let backedUp = false;

    if (isCustomWorkspaceFiles(prevFiles)) {
      const nextSaved = upsertAutoBackup(getState().savedProjects, prevFiles);
      setState({ savedProjects: nextSaved });
      try {
        await set(STORAGE_KEY_SAVED_PROJECTS, nextSaved);
      } catch {
        // Ignore IndexedDB unavailability
      }
      backedUp = true;
    }

    const files: ProjectFile[] = [{ name: 'main.py', content: code }];
    const nextArenaId = options?.arenaId ?? getState().arenaId;
    const nextScene = options?.arenaId ? getArenaPresetById(nextArenaId) : getState().arenaScene;
    const nextSensorSource: SensorSourceMode = options?.arenaId
      ? 'live_arena'
      : getState().sensorSourceMode;

    missionRunAcc = null;
    missionPassedInCurrentRun = false;

    setState({
      projectName: title,
      files,
      activeFileName: 'main.py',
      activeMissionId: null,
      missionVerification: null,
      hintsRevealedCount: 0,
      arenaId: nextArenaId,
      arenaScene: nextScene,
      arenaUndoStack: options?.arenaId ? [] : getState().arenaUndoStack,
      selectedObstacleIndex: null,
      sensorSourceMode: nextSensorSource,
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
    });

    if (options?.autoRun) {
      if (options.arenaId) {
        workerController?.setSensorSourceMode('live_arena');
      }
      if (getState().workerReady) {
        getState().run();
      } else {
        pendingDeepLinkAutoRun = true;
      }
    } else if (options?.arenaId) {
      workerController?.setArenaScene(nextScene);
      workerController?.setSensorSourceMode('live_arena');
    } else {
      getState().stop();
    }

    const { hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(title, files, 'main.py', hardwareConfig, nextArenaId, nextScene, physicsMode);
    return { backedUp };
  },

  applyDeepLink: (link) => {
    const notices: string[] = [];

    if (link.mode) {
      setState({ learningMode: link.mode });
    }

    if (link.missionId) {
      const mission = GUIDED_MISSIONS.find((m) => m.id === link.missionId);
      if (mission) {
        deepLinkOverrodeWorkspace = true;
        workspaceTouched = true;
        const resolvedMode: LearningMode = link.mode ?? 'challenge';
        const challenge = getMissionChallenge(mission.id);
        const files = (
          resolvedMode === 'challenge' && challenge ? challenge.challengeFiles : mission.files
        ).map((f) => ({ ...f }));
        const targetArenaId = link.arenaId ?? mission.recommendedArenaId ?? getState().arenaId;
        const targetScene = getArenaPresetById(targetArenaId);
        missionRunAcc = null;
        missionPassedInCurrentRun = false;
        setState({
          projectName: mission.title,
          files,
          activeFileName: files[0].name,
          activeMissionId: mission.id,
          learningMode: resolvedMode,
          hintsRevealedCount: 0,
          missionVerification: buildEmptyVerification(mission.id),
          arenaId: targetArenaId,
          arenaScene: targetScene,
          arenaUndoStack: [],
          selectedObstacleIndex: null,
          sensorSourceMode: 'live_arena',
          consoleEntries: [],
          errorMessage: null,
          highlightedSource: null,
        });
        workerController?.setArenaScene(targetScene);
        workerController?.setSensorSourceMode('live_arena');
        const modeLabel = resolvedMode === 'challenge' ? 'Challenge Mode' : 'Full Solution';
        notices.push(
          `Loaded Mission ${mission.number} (${modeLabel}): ${mission.title.replace(/^\d+\.\s*/, '')}.`
        );
      }
    } else if (link.arenaId) {
      workspaceTouched = true;
      const targetScene = getArenaPresetById(link.arenaId);
      setState({
        arenaId: link.arenaId,
        arenaScene: targetScene,
        arenaUndoStack: [],
        selectedObstacleIndex: null,
        sensorSourceMode: 'live_arena',
      });
      workerController?.setArenaScene(targetScene);
      workerController?.setSensorSourceMode('live_arena');
      notices.push(`Loaded arena: ${targetScene.name}.`);
    }

    if (link.physicsMode) {
      setState({ physicsMode: link.physicsMode });
      workerController?.setPhysicsMode(link.physicsMode);
    }

    if (link.autoRun) {
      if (getState().workerReady) {
        getState().run();
      } else {
        pendingDeepLinkAutoRun = true;
      }
    }

    if (link.warnings.length > 0) {
      for (const w of link.warnings) {
        getState().logSystemMessage(`[Deep-Link] ${w}`);
      }
    }

    if (notices.length > 0) {
      setState({ deepLinkNotice: notices.join(' ') });
    }
  },

  clearDeepLinkNotice: () => {
    setState({ deepLinkNotice: null });
  },

  saveCurrentProject: async () => {
    const { projectName, files, savedProjects } = getState();
    const existingIdx = savedProjects.findIndex((p) => p.name === projectName);
    const entry: SavedProject = {
      id: existingIdx >= 0 ? savedProjects[existingIdx].id : `proj_${Date.now()}`,
      name: projectName.trim() || 'Untitled Project',
      updatedAt: Date.now(),
      files: files.map((f) => ({ ...f })),
    };
    const next =
      existingIdx >= 0
        ? savedProjects.map((p, i) => (i === existingIdx ? entry : p))
        : [entry, ...savedProjects];
    setState({ savedProjects: next });
    await set(STORAGE_KEY_SAVED_PROJECTS, next);
  },

  loadSavedProject: (id) => {
    workspaceTouched = true;
    const proj = getState().savedProjects.find((p) => p.id === id);
    if (!proj) return;
    getState().stop();
    const files = proj.files.map((f) => ({ ...f }));
    missionRunAcc = null;
    missionPassedInCurrentRun = false;
    setState({
      projectName: proj.name,
      files,
      activeFileName: files[0]?.name ?? 'main.py',
      activeMissionId: null,
      missionVerification: null,
      hintsRevealedCount: 0,
      consoleEntries: [],
      errorMessage: null,
      highlightedSource: null,
    });
    schedulePersistWorkspace(
      proj.name,
      files,
      files[0]?.name ?? 'main.py',
      getState().hardwareConfig,
      getState().arenaId,
      getState().arenaScene,
      getState().physicsMode
    );
  },

  deleteSavedProject: async (id) => {
    const next = getState().savedProjects.filter((p) => p.id !== id);
    setState({ savedProjects: next });
    await set(STORAGE_KEY_SAVED_PROJECTS, next);
  },

  setButton: (which, pressed) => {
    workerController?.setButton(which, pressed);
  },

  setPinTouch: (pin, touched) => {
    const slot =
      pin === 0
        ? SAB_SLOTS.PIN0_TOUCH
        : pin === 1
        ? SAB_SLOTS.PIN1_TOUCH
        : SAB_SLOTS.PIN2_TOUCH;
    workerController?.setSensor(slot, touched ? 1 : 0);
  },

  setSensorValue: (key, value) => {
    setState((s) => ({
      sensorValues: { ...s.sensorValues, [key]: value },
    }));
    const slotMap: Record<keyof SimulatorStoreState['sensorValues'], number> = {
      accelX: SAB_SLOTS.ACCEL_X,
      accelY: SAB_SLOTS.ACCEL_Y,
      accelZ: SAB_SLOTS.ACCEL_Z,
      compassHeading: SAB_SLOTS.COMPASS_HEADING,
      temperature: SAB_SLOTS.TEMPERATURE,
      lightLevel: SAB_SLOTS.LIGHT_LEVEL,
      soundLevel: SAB_SLOTS.SOUND_LEVEL,
    };
    workerController?.setSensor(slotMap[key], value);
  },

  triggerShake: () => {
    workerController?.triggerGesture(1);
  },

  injectRadio: (message) => {
    workerController?.injectRadio(message);
  },

  updateHardwareConfig: (patch) => {
    workspaceTouched = true;
    const next: HardwareConfig = {
      ...getState().hardwareConfig,
      ...patch,
      expansion: {
        ...getState().hardwareConfig.expansion,
        ...(patch.expansion ?? {}),
      },
    };
    setState({ hardwareConfig: next });
    workerController?.setHardwareConfig(next);
    schedulePersistWorkspace(
      getState().projectName,
      getState().files,
      getState().activeFileName,
      next,
      getState().arenaId,
      getState().arenaScene,
      getState().physicsMode
    );
  },

  setExpansionDevice: (pin, device) => {
    workspaceTouched = true;
    const prev = getState().hardwareConfig;
    const next: HardwareConfig = {
      ...prev,
      expansion: { ...prev.expansion, [pin]: device },
    };
    setState({ hardwareConfig: next });
    workerController?.setHardwareConfig(next);
    schedulePersistWorkspace(
      getState().projectName,
      getState().files,
      getState().activeFileName,
      next,
      getState().arenaId,
      getState().arenaScene,
      getState().physicsMode
    );
  },

  setExternalI2CEnabled: (enabled) => {
    workspaceTouched = true;
    const prev = getState().hardwareConfig;
    const next: HardwareConfig = {
      ...prev,
      expansion: { ...prev.expansion, externalI2CDevice: enabled },
    };
    setState({ hardwareConfig: next });
    workerController?.setHardwareConfig(next);
    schedulePersistWorkspace(
      getState().projectName,
      getState().files,
      getState().activeFileName,
      next,
      getState().arenaId,
      getState().arenaScene,
      getState().physicsMode
    );
  },

  setLineSensor: (side, value) => {
    setState((s) => ({
      maqueenInputs: {
        ...s.maqueenInputs,
        [side === 'left' ? 'lineLeft' : 'lineRight']: value,
      },
    }));
    workerController?.setSensor(
      side === 'left' ? SAB_SLOTS.MAQUEEN_LINE_LEFT : SAB_SLOTS.MAQUEEN_LINE_RIGHT,
      value
    );
  },

  setUltrasonicCm: (cm) => {
    setState((s) => ({
      maqueenInputs: { ...s.maqueenInputs, ultrasonicCm: cm },
    }));
    workerController?.setSensor(
      SAB_SLOTS.MAQUEEN_ULTRASONIC_MM,
      cm === null ? -1 : Math.round(cm * 10)
    );
  },

  pressIrRemote: (code) => {
    workerController?.triggerIrRemote(code);
  },

  setExpansionInput: (pin, value) => {
    const key = pin === 0 ? 'expP0' : pin === 1 ? 'expP1' : 'expP2';
    const slot =
      pin === 0
        ? SAB_SLOTS.EXP_P0_INPUT
        : pin === 1
        ? SAB_SLOTS.EXP_P1_INPUT
        : SAB_SLOTS.EXP_P2_INPUT;
    setState((s) => ({
      maqueenInputs: { ...s.maqueenInputs, [key]: value },
    }));
    workerController?.setSensor(slot, value);
  },

  setArenaId: (arenaId) => {
    workspaceTouched = true;
    const saved = getState().savedArenas.find((a) => a.id === arenaId);
    const nextScene = saved
      ? cloneSceneDefinition(saved.scene)
      : getArenaPresetById(arenaId);
    setState({
      arenaId,
      arenaScene: nextScene,
      arenaUndoStack: [],
      selectedObstacleIndex: null,
    });
    workerController?.setArenaScene(nextScene);
    const { projectName, files, activeFileName, hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(
      projectName,
      files,
      activeFileName,
      hardwareConfig,
      arenaId,
      nextScene,
      physicsMode
    );
  },

  setPhysicsMode: (physicsMode) => {
    workspaceTouched = true;
    setState({ physicsMode });
    workerController?.setPhysicsMode(physicsMode);
    const { projectName, files, activeFileName, hardwareConfig, arenaId, arenaScene } = getState();
    schedulePersistWorkspace(
      projectName,
      files,
      activeFileName,
      hardwareConfig,
      arenaId,
      arenaScene,
      physicsMode
    );
  },

  setSensorSourceMode: (sensorSourceMode) => {
    setState({ sensorSourceMode });
    workerController?.setSensorSourceMode(sensorSourceMode);
  },

  toggleShowTrail: () => {
    setState((s) => ({ showTrail: !s.showTrail }));
  },

  resetRobotPose: () => {
    workerController?.resetPose();
  },

  setArenaTool: (arenaTool) => {
    setState({ arenaTool });
  },

  setBrushWidthMm: (brushWidthMm) => {
    setState({ brushWidthMm: Math.max(8, Math.min(60, Math.round(brushWidthMm))) });
  },

  setSelectedObstacleIndex: (selectedObstacleIndex) => {
    setState({ selectedObstacleIndex });
  },

  pushArenaUndoSnapshot: () => {
    const prev = cloneSceneDefinition(getState().arenaScene);
    setState((s) => ({
      arenaUndoStack: [...s.arenaUndoStack.slice(-29), prev],
    }));
  },

  paintFloorSegment: (x1, y1, x2, y2, widthMm, color) => {
    workspaceTouched = true;
    const current = getState().arenaScene;
    const strokes = current.floorStrokes.map((s) => ({
      ...s,
      points: s.points ? s.points.map((p) => ({ ...p })) : undefined,
    }));
    const last = strokes[strokes.length - 1];
    if (
      last &&
      last.kind === 'polyline' &&
      !last.closed &&
      last.color === color &&
      Math.abs(last.widthMm - widthMm) < 0.5 &&
      last.points &&
      last.points.length > 0 &&
      Math.hypot(last.points[last.points.length - 1].x - x1, last.points[last.points.length - 1].y - y1) <= 2.0
    ) {
      last.points.push({ x: Math.round(x2 * 10) / 10, y: Math.round(y2 * 10) / 10 });
    } else {
      strokes.push({
        kind: 'polyline',
        color,
        widthMm,
        points: [
          { x: Math.round(x1 * 10) / 10, y: Math.round(y1 * 10) / 10 },
          { x: Math.round(x2 * 10) / 10, y: Math.round(y2 * 10) / 10 },
        ],
      });
    }
    const nextScene: WorldSceneDefinition = { ...current, floorStrokes: strokes };
    setState({ arenaScene: nextScene });
    workerController?.pushWorldMutation(
      WORLD_MUTATION_OP.DRAW_CAPSULE,
      x1,
      y1,
      x2,
      y2,
      widthMm / 2,
      color
    );
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
  },

  addArenaObstacle: (kind, x, y, widthOrRadius, height = 80) => {
    workspaceTouched = true;
    getState().pushArenaUndoSnapshot();
    const current = getState().arenaScene;
    const idNum = nextCustomObstacleNum(current.obstacles);
    const newObs: WorldObstacle =
      kind === 'circle'
        ? {
            id: `obs-custom-${idNum}`,
            kind: 'circle',
            x: Math.max(widthOrRadius, Math.min(current.widthMm - widthOrRadius, x)),
            y: Math.max(widthOrRadius, Math.min(current.heightMm - widthOrRadius, y)),
            radius: Math.max(15, widthOrRadius),
            color: '#475569',
            label: `P${idNum}`,
          }
        : {
            id: `obs-custom-${idNum}`,
            kind: 'rect',
            x: Math.max(0, Math.min(current.widthMm - widthOrRadius, x - widthOrRadius / 2)),
            y: Math.max(0, Math.min(current.heightMm - height, y - height / 2)),
            width: Math.max(20, widthOrRadius),
            height: Math.max(20, height),
            color: '#334155',
            label: `B${idNum}`,
          };

    const nextObstacles = [...current.obstacles, newObs];
    const nextScene: WorldSceneDefinition = { ...current, obstacles: nextObstacles };
    const newIndex = nextObstacles.length - 1;
    setState({ arenaScene: nextScene, selectedObstacleIndex: newIndex });
    workerController?.pushWorldMutation(
      WORLD_MUTATION_OP.ADD_OBSTACLE,
      kind === 'circle' ? 1 : 0,
      newObs.x,
      newObs.y,
      newObs.kind === 'circle' ? newObs.radius : newObs.width,
      newObs.kind === 'rect' ? newObs.height : 0,
      idNum
    );
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
    return newIndex;
  },

  updateArenaObstacle: (index, x, y, widthOrRadius, height) => {
    workspaceTouched = true;
    const current = getState().arenaScene;
    const target = current.obstacles[index];
    if (!target) return;

    const updated: WorldObstacle =
      target.kind === 'rect'
        ? {
            ...target,
            x: Math.max(0, Math.min(current.widthMm - 20, x)),
            y: Math.max(0, Math.min(current.heightMm - 20, y)),
            width: Math.max(20, Math.min(current.widthMm - Math.max(0, x), widthOrRadius)),
            height: Math.max(20, Math.min(current.heightMm - Math.max(0, y), height)),
          }
        : {
            ...target,
            radius: Math.max(15, Math.min(250, widthOrRadius)),
            x: Math.max(widthOrRadius, Math.min(current.widthMm - widthOrRadius, x)),
            y: Math.max(widthOrRadius, Math.min(current.heightMm - widthOrRadius, y)),
          };

    const nextObstacles = current.obstacles.map((o, i) => (i === index ? updated : o));
    const nextScene: WorldSceneDefinition = { ...current, obstacles: nextObstacles };
    setState({ arenaScene: nextScene });
    workerController?.pushWorldMutation(
      WORLD_MUTATION_OP.UPDATE_OBSTACLE,
      index,
      updated.x,
      updated.y,
      updated.kind === 'circle' ? updated.radius : updated.width,
      updated.kind === 'rect' ? updated.height : 0
    );
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
  },

  deleteArenaObstacle: (index) => {
    workspaceTouched = true;
    const current = getState().arenaScene;
    if (index < 0 || index >= current.obstacles.length) return;
    getState().pushArenaUndoSnapshot();
    const nextObstacles = current.obstacles.filter((_, i) => i !== index);
    const nextScene: WorldSceneDefinition = { ...current, obstacles: nextObstacles };
    setState({ arenaScene: nextScene, selectedObstacleIndex: null });
    workerController?.pushWorldMutation(WORLD_MUTATION_OP.DELETE_OBSTACLE, index);
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
  },

  setArenaStartPose: (x, y, thetaRad) => {
    workspaceTouched = true;
    const current = getState().arenaScene;
    const clampedX = Math.max(45, Math.min(current.widthMm - 45, x));
    const clampedY = Math.max(45, Math.min(current.heightMm - 45, y));
    const nextScene: WorldSceneDefinition = {
      ...current,
      startPose: { x: clampedX, y: clampedY, thetaRad },
    };
    setState({ arenaScene: nextScene });
    workerController?.pushWorldMutation(
      WORLD_MUTATION_OP.SET_START_POSE,
      clampedX,
      clampedY,
      thetaRad
    );
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
  },

  clearArenaFloor: () => {
    workspaceTouched = true;
    getState().pushArenaUndoSnapshot();
    const current = getState().arenaScene;
    const nextScene: WorldSceneDefinition = { ...current, floorStrokes: [] };
    setState({ arenaScene: nextScene });
    workerController?.pushWorldMutation(WORLD_MUTATION_OP.CLEAR_FLOOR);
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, nextScene, physicsMode);
  },

  resetCurrentArena: () => {
    workspaceTouched = true;
    const { arenaId, savedArenas } = getState();
    getState().pushArenaUndoSnapshot();
    const saved = savedArenas.find((a) => a.id === arenaId);
    const fresh = saved
      ? cloneSceneDefinition(saved.scene)
      : getArenaPresetById(arenaId);
    setState({ arenaScene: fresh, selectedObstacleIndex: null });
    workerController?.setArenaScene(fresh, true);
    const { projectName, files, activeFileName, hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, fresh, physicsMode);
  },

  undoArenaEdit: () => {
    const stack = getState().arenaUndoStack;
    if (stack.length === 0) return;
    const prev = stack[stack.length - 1];
    const nextStack = stack.slice(0, -1);
    setState({
      arenaScene: cloneSceneDefinition(prev),
      arenaUndoStack: nextStack,
      selectedObstacleIndex: null,
    });
    workerController?.setArenaScene(prev, false);
    const { projectName, files, activeFileName, hardwareConfig, arenaId, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, arenaId, prev, physicsMode);
  },

  saveCustomArena: async (rawName) => {
    const cleanName = rawName.trim() || `Custom Course ${getState().savedArenas.length + 1}`;
    const { arenaScene, savedArenas } = getState();
    const existingIdx = savedArenas.findIndex((a) => a.name === cleanName);
    const id = existingIdx >= 0 ? savedArenas[existingIdx].id : `custom_arena_${Date.now()}`;
    const sceneCopy: WorldSceneDefinition = {
      ...cloneSceneDefinition(arenaScene),
      id,
      name: cleanName,
    };
    const entry: SavedArena = {
      id,
      name: cleanName,
      updatedAt: Date.now(),
      scene: sceneCopy,
    };
    const next =
      existingIdx >= 0
        ? savedArenas.map((a, i) => (i === existingIdx ? entry : a))
        : [entry, ...savedArenas];
    setState({ savedArenas: next, arenaId: id, arenaScene: sceneCopy });
    await set(STORAGE_KEY_SAVED_ARENAS, next);
    const { projectName, files, activeFileName, hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, id, sceneCopy, physicsMode);
  },

  loadSavedArena: (id) => {
    getState().setArenaId(id);
  },

  deleteSavedArena: async (id) => {
    const next = getState().savedArenas.filter((a) => a.id !== id);
    setState({ savedArenas: next });
    await set(STORAGE_KEY_SAVED_ARENAS, next);
    if (getState().arenaId === id) {
      getState().setArenaId(ARENA_PRESETS[0].id);
    }
  },

  importArenaScene: (scene) => {
    workspaceTouched = true;
    const sanitized = sanitizeSceneDefinition(scene);
    if (!sanitized) return;
    const imported = cloneSceneDefinition(sanitized);
    setState({
      arenaId: imported.id,
      arenaScene: imported,
      arenaUndoStack: [],
      selectedObstacleIndex: null,
    });
    workerController?.setArenaScene(imported, true);
    const { projectName, files, activeFileName, hardwareConfig, physicsMode } = getState();
    schedulePersistWorkspace(projectName, files, activeFileName, hardwareConfig, imported.id, imported, physicsMode);
  },
}));
