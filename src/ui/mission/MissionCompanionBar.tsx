import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Eye,
  Lightbulb,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getMissionChallenge } from '../../content/missionChallenges';
import { GUIDED_MISSIONS } from '../../content/starterProjects';
import { getStarLabel } from '../../sim/progression/ProgressionEngine';
import { useSimulatorStore } from '../../store/useSimulatorStore';
import { Tooltip } from '../common/Tooltip';

interface MissionCompanionBarProps {
  onNextMission?: (missionId: string) => void;
}

/**
 * Compact, calm Mission Strip rendered right above the Code Editor whenever a
 * Guided Mission is active. Houses Challenge/Solution mode switching, live
 * auto-checked goals, progressive 3-tier hints, and Reset Starter Code.
 */
export function MissionCompanionBar({ onNextMission }: MissionCompanionBarProps) {
  const activeMissionId = useSimulatorStore((s) => s.activeMissionId);
  const learningMode = useSimulatorStore((s) => s.learningMode);
  const hintsRevealedCount = useSimulatorStore((s) => s.hintsRevealedCount);
  const missionVerification = useSimulatorStore((s) => s.missionVerification);
  const physicsMode = useSimulatorStore((s) => s.physicsMode);

  const setLearningMode = useSimulatorStore((s) => s.setLearningMode);
  const revealNextHint = useSimulatorStore((s) => s.revealNextHint);
  const resetMissionStarterCode = useSimulatorStore((s) => s.resetMissionStarterCode);
  const exitActiveMission = useSimulatorStore((s) => s.exitActiveMission);
  const loadStarterProject = useSimulatorStore((s) => s.loadStarterProject);

  const [drawer, setDrawer] = useState<'none' | 'goals' | 'hints'>('none');
  const [confirmingSolution, setConfirmingSolution] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);

  // Reset transient confirmations when switching missions
  useEffect(() => {
    setConfirmingSolution(false);
    setConfirmingReset(false);
    if (activeMissionId) {
      setDrawer('goals');
    } else {
      setDrawer('none');
    }
  }, [activeMissionId]);

  if (!activeMissionId) return null;

  const mission = GUIDED_MISSIONS.find((m) => m.id === activeMissionId);
  const challenge = getMissionChallenge(activeMissionId);
  if (!mission || !challenge) return null;

  const nextMission = GUIDED_MISSIONS.find((m) => m.number === mission.number + 1) ?? null;
  const passedCount = missionVerification?.passedCount ?? 0;
  const totalCount = missionVerification?.totalCount ?? challenge.goals.length;
  const allPassed = missionVerification?.allPassed ?? false;
  const isDrivingMission =
    mission.category === 'motors' || mission.category === 'autonomous';
  const earnedStarsThisRun: 1 | 2 | 3 =
    learningMode !== 'challenge' ? 1 : hintsRevealedCount === 0 ? 3 : 2;

  const handleRequestSolution = () => {
    if (learningMode === 'solution') return;
    setConfirmingReset(false);
    setConfirmingSolution(true);
  };

  const handleConfirmSolution = () => {
    setConfirmingSolution(false);
    setLearningMode('solution');
  };

  const handleSwitchToChallenge = () => {
    setConfirmingSolution(false);
    setConfirmingReset(false);
    setLearningMode('challenge');
  };

  const handleGoNextMission = () => {
    if (!nextMission) return;
    loadStarterProject(nextMission.id, false, 'challenge');
    onNextMission?.(nextMission.id);
  };

  return (
    <div className="shrink-0 border-b border-slate-800 bg-slate-900 text-xs">
      {/* Compact Top Strip */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
            M{mission.number}
          </span>

          <Tooltip label="Toggle live mission goals & objective checklist">
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'goals' ? 'none' : 'goals'))}
              className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                allPassed
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : drawer === 'goals'
                  ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {allPassed ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              ) : (
                <Target className="h-3 w-3 text-sky-400" />
              )}
              <span>
                Goals {passedCount}/{totalCount}
              </span>
            </button>
          </Tooltip>

          <Tooltip label="Stuck? Reveal progressive hints one step at a time (Concept → API → Structure)">
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'hints' ? 'none' : 'hints'))}
              className={`flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                drawer === 'hints'
                  ? 'btn-on-solid border-amber-500 bg-amber-500 text-white'
                  : 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Hints ({hintsRevealedCount}/3)</span>
            </button>
          </Tooltip>
        </div>

        {/* Mode Toggle (Challenge | Solution) + Exit Mission */}
        <div className="flex items-center gap-1.5">
          <div
            className="flex items-center rounded-md border border-slate-700 bg-slate-950 p-0.5 text-[10px]"
            role="group"
            aria-label="Mission learning mode"
          >
            <Tooltip label="Challenge Mode: write the code yourself using # TODO guides and hints">
              <button
                type="button"
                onClick={handleSwitchToChallenge}
                className={`rounded px-2 py-0.5 font-semibold transition ${
                  learningMode === 'challenge'
                    ? 'btn-on-solid bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Challenge
              </button>
            </Tooltip>
            <Tooltip label="View the full working reference solution (your Challenge draft stays saved!)">
              <button
                type="button"
                onClick={handleRequestSolution}
                className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition ${
                  learningMode === 'solution'
                    ? 'btn-on-solid bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="h-2.5 w-2.5" />
                Solution
              </button>
            </Tooltip>
          </div>

          <Tooltip label="Exit Mission Strip and continue free coding">
            <button
              type="button"
              onClick={exitActiveMission}
              aria-label="Exit Mission Strip"
              className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Gentle 1-Click Confirmation Before Showing Full Solution */}
      {confirmingSolution && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-700 bg-amber-500/10 px-3 py-2 text-[11px]">
          <span className="text-slate-200">
            <strong>Peek at the full solution?</strong> Your own Challenge code stays safely saved
            so you can switch back anytime.
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmingSolution(false)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-medium text-slate-300 hover:bg-slate-800"
            >
              Keep Trying
            </button>
            <button
              type="button"
              onClick={handleConfirmSolution}
              className="btn-on-solid rounded bg-emerald-600 px-2.5 py-0.5 font-semibold text-white hover:opacity-90"
            >
              View Solution
            </button>
          </div>
        </div>
      )}

      {/* Celebratory Mission Complete Banner */}
      {allPassed && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/35 bg-emerald-500/12 px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-emerald-300">
            <Trophy className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="inline-flex items-center gap-0.5" aria-label={`${earnedStarsThisRun} of 3 stars`}>
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-3.5 w-3.5 ${
                    n <= earnedStarsThisRun ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                  }`}
                />
              ))}
            </span>
            <span>
              <strong>
                Mission {mission.number} Complete — {getStarLabel(earnedStarsThisRun)}!
              </strong>{' '}
              <span className="text-slate-300">
                ({learningMode === 'challenge'
                  ? `Challenge · ${hintsRevealedCount} hint${hintsRevealedCount === 1 ? '' : 's'}`
                  : 'Solution Mode'}
                {isDrivingMission && physicsMode === 'ideal'
                  ? ' — try Realistic Mode next!'
                  : ''}
                )
              </span>
            </span>
            {physicsMode === 'realistic' && (
              <span className="inline-flex items-center gap-0.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                <Shield className="h-2.5 w-2.5" />
                Realistic
              </span>
            )}
          </div>
          {nextMission && (
            <button
              type="button"
              onClick={handleGoNextMission}
              className="btn-on-solid flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
            >
              Next: M{nextMission.number}
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Expandable Inline Goals Panel */}
      {drawer === 'goals' && (
        <div className="space-y-2 border-t border-dashed border-slate-700 bg-slate-950/75 px-3 py-2.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] leading-relaxed text-slate-300">
              <strong className="text-slate-100">Challenge:</strong> {challenge.challengePrompt}
            </p>
            {learningMode === 'challenge' && (
              <div className="shrink-0">
                {confirmingReset ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingReset(false);
                        resetMissionStarterCode();
                      }}
                      className="btn-on-solid rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <Tooltip label="Reset editor back to the original # TODO starter scaffold">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(true)}
                      className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-slate-800"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Reset Starter
                    </button>
                  </Tooltip>
                )}
              </div>
            )}
          </div>

          <ul className="space-y-1">
            {(missionVerification?.goals ??
              challenge.goals.map((g) => ({ id: g.id, label: g.label, passed: false }))).map(
              (goal) => (
                <li key={goal.id} className="flex items-center gap-2 text-[11px]">
                  {goal.passed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  )}
                  <span className={goal.passed ? 'font-medium text-emerald-300' : 'text-slate-300'}>
                    {goal.label}
                  </span>
                </li>
              )
            )}
          </ul>

          {learningMode === 'challenge' && !allPassed && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
              <span className="text-[11px] text-slate-400">
                Need a nudge without spoiling the answer?
              </span>
              <button
                type="button"
                onClick={() => {
                  if (hintsRevealedCount === 0) revealNextHint();
                  setDrawer('hints');
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/25"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {hintsRevealedCount === 0
                  ? 'Need a Hint? (Unlock 1/3)'
                  : `View Hints (${hintsRevealedCount}/3)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Expandable Inline Progressive 3-Tier Hints Panel */}
      {drawer === 'hints' && (
        <div className="max-h-52 space-y-2 overflow-y-auto border-t border-dashed border-slate-700 bg-slate-950/75 px-3 py-2.5">
          {hintsRevealedCount === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Stuck? Unlock hints one step at a time — Concept → API → Code Skeleton.
              </span>
              <button
                type="button"
                onClick={revealNextHint}
                className="btn-on-solid flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
              >
                <Lightbulb className="h-3 w-3" />
                Reveal Hint 1 of 3
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {challenge.hints.slice(0, hintsRevealedCount).map((hint, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-amber-500/25 bg-slate-900 p-2 text-[11px]"
                >
                  <div className="mb-0.5 flex items-center gap-1 font-semibold text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    Hint {idx + 1}{' '}
                    <span className="font-normal text-slate-400">
                      ({idx === 0 ? 'Concept' : idx === 1 ? 'MicroPython API' : 'Structure'})
                    </span>
                  </div>
                  {idx === 2 ? (
                    <pre className="mt-1 overflow-x-auto rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] leading-relaxed text-slate-200">
                      {hint}
                    </pre>
                  ) : (
                    <p className="leading-relaxed text-slate-300">{hint}</p>
                  )}
                </div>
              ))}

              <div className="flex items-center justify-between gap-2 pt-0.5">
                {hintsRevealedCount < 3 ? (
                  <button
                    type="button"
                    onClick={revealNextHint}
                    className="btn-on-solid flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
                  >
                    <Lightbulb className="h-3 w-3" />
                    Reveal Hint {hintsRevealedCount + 1} of 3
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    All 3 hints unlocked! Still stuck? You can peek at <strong>Solution</strong>{' '}
                    above anytime.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
