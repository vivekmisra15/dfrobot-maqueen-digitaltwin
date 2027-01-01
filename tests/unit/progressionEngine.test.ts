import { describe, expect, it } from 'vitest';
import { GUIDED_MISSIONS } from '../../src/content/starterProjects';
import {
  MAX_TOTAL_STARS,
  SKILL_TRACKS,
  buildActivityHeatmap,
  buildProgressExportBundle,
  computeBuilderRank,
  computeSkillTrackSummaries,
  computeStreakSummary,
  countCompletedMissions,
  countTotalStars,
  evaluateMilestoneBadges,
  getMissionStars,
  getStarLabel,
  isValidDateKey,
  recordActiveDay,
  sanitizeAndMergeProgressImport,
  type MissionCompletionRecord,
  type ProgressionData,
} from '../../src/sim/progression/ProgressionEngine';

describe('ProgressionEngine (v1.3 Gamification & Kind Streaks)', () => {
  it('computes 3-star mastery accurately from completion records', () => {
    expect(getMissionStars(undefined)).toBe(0);
    expect(getStarLabel(0)).toBe('Not Started');

    const sol: MissionCompletionRecord = {
      completedAt: 1000,
      bestMode: 'solution',
      fewestHints: 0,
      passedRealistic: false,
    };
    expect(getMissionStars(sol)).toBe(1);
    expect(getStarLabel(1)).toBe('Solution Explorer');

    const chalWithHints: MissionCompletionRecord = {
      completedAt: 2000,
      bestMode: 'challenge',
      fewestHints: 2,
      passedRealistic: false,
    };
    expect(getMissionStars(chalWithHints)).toBe(2);
    expect(getStarLabel(2)).toBe('Challenge Builder');

    const soloMaster: MissionCompletionRecord = {
      completedAt: 3000,
      bestMode: 'challenge',
      fewestHints: 0,
      passedRealistic: true,
    };
    expect(getMissionStars(soloMaster)).toBe(3);
    expect(getStarLabel(3)).toBe('Solo Master');

    expect(
      countTotalStars({
        'front-headlights': sol,
        'rgb-underglow-lights': chalWithHints,
        'servo-sweep': soloMaster,
        'bogus-unknown-id': soloMaster,
      })
    ).toBe(6);
    expect(
      countCompletedMissions({
        'front-headlights': sol,
        'bogus-unknown-id': soloMaster,
      })
    ).toBe(1);
    expect(MAX_TOTAL_STARS).toBe(51);
  });

  it('maps all 5 Skill Tracks cleanly to all 17 Guided Missions with no duplicates or gaps', () => {
    expect(SKILL_TRACKS).toHaveLength(5);
    const trackMissionIds = SKILL_TRACKS.flatMap((t) => t.missionIds);
    const uniqueIds = new Set(trackMissionIds);
    expect(trackMissionIds.length).toBe(GUIDED_MISSIONS.length);
    expect(uniqueIds.size).toBe(GUIDED_MISSIONS.length);

    for (const mission of GUIDED_MISSIONS) {
      expect(uniqueIds.has(mission.id)).toBe(true);
    }

    const completed: Record<string, MissionCompletionRecord> = {
      'microbit-buttons-music': {
        completedAt: 1,
        bestMode: 'challenge',
        fewestHints: 0,
        passedRealistic: false,
      },
      'custom-library-demo': {
        completedAt: 2,
        bestMode: 'challenge',
        fewestHints: 1,
        passedRealistic: false,
      },
      'infinite-loop-safety': {
        completedAt: 3,
        bestMode: 'solution',
        fewestHints: 0,
        passedRealistic: false,
      },
    };
    const summaries = computeSkillTrackSummaries(completed);
    expect(summaries[0].completedCount).toBe(3);
    expect(summaries[0].totalCount).toBe(3);
    expect(summaries[0].earnedStars).toBe(6);
    expect(summaries[0].maxStars).toBe(9);
    expect(summaries[0].isComplete).toBe(true);
    expect(summaries[1].completedCount).toBe(0);
    expect(summaries[1].isComplete).toBe(false);
  });

  it('enforces Kind Daily Streak with 2 automatic rest days per Mon–Sun week', () => {
    // 2027-01-04 is Monday, 2027-01-08 is Friday, Sat/Sun (09/10) skipped, Mon 2027-01-11 active
    const weekdayStudent = [
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
      '2027-01-08',
      // Sat 2027-01-09 & Sun 2027-01-10 are 2 automatic rest days
      '2027-01-11',
    ];
    const s1 = computeStreakSummary(weekdayStudent, '2027-01-11');
    expect(s1.currentDailyStreak).toBe(6);
    expect(s1.longestDailyStreak).toBe(6);
    expect(s1.activeToday).toBe(true);
    expect(s1.currentWeeklyStreak).toBe(2);

    // Still alive if user took 2 rest days right up to today (coded Fri 2027-01-08, today Sun 2027-01-10)
    const sGrace = computeStreakSummary(
      ['2027-01-06', '2027-01-07', '2027-01-08'],
      '2027-01-10'
    );
    expect(sGrace.currentDailyStreak).toBe(3);
    expect(sGrace.activeToday).toBe(false);

    // Missing 3 days (coded Thu 2027-01-07, today Sun 2027-01-10) breaks current daily streak
    const sBrokenGrace = computeStreakSummary(
      ['2027-01-05', '2027-01-06', '2027-01-07'],
      '2027-01-10'
    );
    expect(sBrokenGrace.currentDailyStreak).toBe(0);
    expect(sBrokenGrace.longestDailyStreak).toBe(3);

    // Missing 3 days in the same Mon–Sun week (Mon active, Tue/Wed/Thu missed, Fri active) breaks streak
    const sThreeMissedSameWeek = computeStreakSummary(
      ['2027-01-04', '2027-01-08'],
      '2027-01-08'
    );
    expect(sThreeMissedSameWeek.currentDailyStreak).toBe(1);

    // Missing 3 consecutive days across a week boundary (Fri active, Sat/Sun/Mon missed, Tue active) breaks streak
    const sThreeAcrossBoundary = computeStreakSummary(
      ['2027-01-08', '2027-01-12'],
      '2027-01-12'
    );
    expect(sThreeAcrossBoundary.currentDailyStreak).toBe(1);
  });

  it('tracks Weekly Builder Streak cleanly across a calendar year boundary', () => {
    // 2026-12-27 (Sun, week of Dec 21), 2027-01-01 (Fri, week of Dec 28), 2027-01-06 (Wed, week of Jan 4)
    const crossYear = ['2026-12-27', '2027-01-01', '2027-01-06'];
    const summary = computeStreakSummary(crossYear, '2027-01-10');
    expect(summary.currentWeeklyStreak).toBe(3);
    expect(summary.longestWeeklyStreak).toBe(3);
  });

  it('builds a 12-week Mon–Sun activity heatmap with accurate flags', () => {
    const today = '2027-01-07'; // Thursday
    const cols = buildActivityHeatmap(['2027-01-04', '2027-01-07'], today, 12);
    expect(cols).toHaveLength(12);
    for (const col of cols) {
      expect(col.days).toHaveLength(7);
    }
    const lastCol = cols[11];
    expect(lastCol.weekStartKey).toBe('2027-01-04');
    expect(lastCol.days[0].dateKey).toBe('2027-01-04');
    expect(lastCol.days[0].active).toBe(true);
    expect(lastCol.days[3].dateKey).toBe('2027-01-07');
    expect(lastCol.days[3].isToday).toBe(true);
    expect(lastCol.days[3].active).toBe(true);
    expect(lastCol.days[4].isFuture).toBe(true);
  });

  it('evaluates all 10 Milestone Badges and Builder Rank XP accurately', () => {
    const baseProg = recordActiveDay({ activeDays: [], totalRuns: 0 }, '2027-01-04');
    const prog3 = recordActiveDay(
      recordActiveDay(baseProg, '2027-01-05'),
      '2027-01-06'
    );
    expect(prog3.totalRuns).toBe(3);
    expect(prog3.activeDays).toEqual(['2027-01-04', '2027-01-05', '2027-01-06']);

    const completedAll17: Record<string, MissionCompletionRecord> = {};
    for (const m of GUIDED_MISSIONS) {
      completedAll17[m.id] = {
        completedAt: 100,
        bestMode: 'challenge',
        fewestHints: 0,
        passedRealistic: m.id === 'black-line-follower',
      };
    }

    const streak = computeStreakSummary(prog3.activeDays, '2027-01-06');
    const badges = evaluateMilestoneBadges(completedAll17, prog3, streak);
    expect(badges).toHaveLength(10);
    expect(badges.every((b) => b.earned)).toBe(true);

    const rank = computeBuilderRank(completedAll17, prog3, badges);
    // 51*20 + 10*40 + 3*15 = 1020 + 400 + 45 = 1465 XP -> Robotics Architect (Level 5)
    expect(rank.level).toBe(5);
    expect(rank.title).toBe('Robotics Architect');
    expect(rank.xp).toBe(1465);
    expect(rank.progressPercent).toBe(100);
  });

  it('exports and non-destructively merges imported JSON progress backups', () => {
    const localCompleted: Record<string, MissionCompletionRecord> = {
      'front-headlights': {
        completedAt: 1000,
        bestMode: 'solution',
        fewestHints: 0,
        passedRealistic: false,
      },
      'raw-i2c-motors': {
        completedAt: 2000,
        bestMode: 'challenge',
        fewestHints: 0,
        passedRealistic: true,
      },
    };
    const localProg: ProgressionData = {
      activeDays: ['2027-01-04', '2027-01-05'],
      totalRuns: 5,
    };

    const incomingBundle = buildProgressExportBundle(
      {
        'front-headlights': {
          completedAt: 3000,
          bestMode: 'challenge',
          fewestHints: 1,
          passedRealistic: false,
        },
        'raw-i2c-motors': {
          completedAt: 2500,
          bestMode: 'solution',
          fewestHints: 3,
          passedRealistic: false,
        },
        'servo-sweep': {
          completedAt: 4000,
          bestMode: 'challenge',
          fewestHints: 0,
          passedRealistic: false,
        },
      },
      {
        activeDays: ['2027-01-05', '2027-01-06'],
        totalRuns: 12,
      }
    );

    const merged = sanitizeAndMergeProgressImport(incomingBundle, localCompleted, localProg);
    expect(merged).not.toBeNull();
    // front-headlights upgraded from solution (1★) to challenge w/ 1 hint (2★)
    expect(merged!.completedMissions['front-headlights'].bestMode).toBe('challenge');
    expect(merged!.completedMissions['front-headlights'].fewestHints).toBe(1);
    // raw-i2c-motors kept local 3★ + realistic shield instead of downgrading to incoming solution
    expect(merged!.completedMissions['raw-i2c-motors'].bestMode).toBe('challenge');
    expect(merged!.completedMissions['raw-i2c-motors'].fewestHints).toBe(0);
    expect(merged!.completedMissions['raw-i2c-motors'].passedRealistic).toBe(true);
    // servo-sweep added cleanly
    expect(getMissionStars(merged!.completedMissions['servo-sweep'])).toBe(3);
    // activeDays unioned and runs kept max
    expect(merged!.progression.activeDays).toEqual(['2027-01-04', '2027-01-05', '2027-01-06']);
    expect(merged!.progression.totalRuns).toBe(12);

    // Invalid payloads rejected cleanly
    expect(sanitizeAndMergeProgressImport(null, localCompleted, localProg)).toBeNull();
    expect(
      sanitizeAndMergeProgressImport({ schemaVersion: 99 }, localCompleted, localProg)
    ).toBeNull();

    // Unknown/bogus mission IDs in imports are stripped so stars never exceed 51 or falsely unlock Maqueen Master
    const withBogus = sanitizeAndMergeProgressImport(
      {
        schemaVersion: 1,
        completedMissions: {
          'not-a-real-mission': {
            completedAt: 1,
            bestMode: 'challenge',
            fewestHints: 0,
            passedRealistic: true,
          },
        },
        progression: { activeDays: ['2027-02-30', '2027-01-08'], totalRuns: 1 },
      },
      {},
      { activeDays: [], totalRuns: 0 }
    );
    expect(withBogus).not.toBeNull();
    expect(Object.keys(withBogus!.completedMissions)).toHaveLength(0);
    expect(withBogus!.progression.activeDays).toEqual(['2027-01-08']);
  });

  it('handles mid-week Day 1 rest-day counts, same-week monotonicity & strict calendar validation', () => {
    // Brand-new user starting on Friday 2027-01-01 has 0 rest days used (not penalized for Mon–Thu!)
    const dayOneFriday = computeStreakSummary(['2027-01-01'], '2027-01-01');
    expect(dayOneFriday.currentDailyStreak).toBe(1);
    expect(dayOneFriday.restDaysUsedThisWeek).toBe(0);

    // User who coded Mon–Wed (Jan 4–6), rested Thu (Jan 7), checks Fri (Jan 8) -> 1/2 rest days used
    const midWeekRest = computeStreakSummary(
      ['2027-01-04', '2027-01-05', '2027-01-06'],
      '2027-01-08'
    );
    expect(midWeekRest.currentDailyStreak).toBe(3);
    expect(midWeekRest.restDaysUsedThisWeek).toBe(1);

    // Monotonicity when pending gap day + prior missed days in same Mon–Sun week reach 3:
    // Coded Sun 03, missed Mon 04, coded Tue 05, missed Wed 06, coded Thu 07, missed Fri 08
    const beforeSat = computeStreakSummary(
      ['2027-01-03', '2027-01-05', '2027-01-07'],
      '2027-01-09'
    );
    const afterSat = computeStreakSummary(
      ['2027-01-03', '2027-01-05', '2027-01-07', '2027-01-09'],
      '2027-01-09'
    );
    expect(beforeSat.currentDailyStreak).toBe(2); // Tue + Thu (Fri gap + Wed gap = 2 rest days used)
    expect(afterSat.currentDailyStreak).toBe(3); // Monotonic +1 when coding today!

    // Strict calendar date validation
    expect(isValidDateKey('2027-01-01')).toBe(true);
    expect(isValidDateKey('2028-02-29')).toBe(true); // Leap year
    expect(isValidDateKey('2027-02-29')).toBe(false); // Non-leap year
    expect(isValidDateKey('2027-02-30')).toBe(false);
    expect(isValidDateKey('2027-13-01')).toBe(false);
    expect(isValidDateKey('2027-00-10')).toBe(false);
  });
});
