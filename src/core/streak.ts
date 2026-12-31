import {
  BADGE_DEFINITIONS,
  CHUXI_DATE,
  CHUNJIE_DATE,
  PLAN_MAX_DATE,
  PLAN_MIN_DATE,
  TERM1_END_DATE,
  TRANSITION_END_DATE,
  computeCompanionLevel,
} from '../data';
import type {
  DayCheckIn,
  StreakSummary,
  UnlockedBadge,
} from '../types/state';
import { addDays, clampPlanDate, diffDays } from './calendar';
import { resolveDayPlan } from './planResolver';

const HOLIDAY_FLEX_DATES = new Set([CHUXI_DATE, CHUNJIE_DATE]);

function hasValidSubjectCheckIn(record: DayCheckIn | undefined): boolean {
  return Boolean(record && record.completedSubjects.length >= 1);
}

function isHolidayBridgeDate(dateStr: string): boolean {
  return HOLIDAY_FLEX_DATES.has(dateStr);
}

/**
 * Computes active streak, longest streak, XP, companion level, and badges
 * strictly matching SPEC Section 3.5 & Section 4 contracts.
 */
export function computeStreak(
  checkIns: Record<string, DayCheckIn>,
  anchorDate: string
): StreakSummary {
  const safeAnchor = clampPlanDate(anchorDate);

  // Determine scan horizon: at least up to TERM1_END_DATE and max of anchor / checkIn dates
  let scanEnd = TERM1_END_DATE;
  if (safeAnchor > scanEnd) scanEnd = safeAnchor;
  for (const d of Object.keys(checkIns)) {
    if (d >= PLAN_MIN_DATE && d <= PLAN_MAX_DATE && d > scanEnd) {
      scanEnd = d;
    }
  }

  const totalScanDays = diffDays(PLAN_MIN_DATE, scanEnd);
  let running = 0;
  let runningUsedBridge = false;
  let longestStreak = 0;
  let runningAtAnchor = 0;
  let runningBeforeAnchor = 0;
  let usedBridgeAtAnchor = false;
  let usedBridgeBeforeAnchor = false;

  for (let i = 0; i <= totalScanDays; i += 1) {
    const d = addDays(PLAN_MIN_DATE, i);
    const rec = checkIns[d];

    if (d === safeAnchor) {
      runningBeforeAnchor = running;
      usedBridgeBeforeAnchor = runningUsedBridge;
    }

    if (hasValidSubjectCheckIn(rec)) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else if (isHolidayBridgeDate(d)) {
      // Holiday bridge preserves prior streak `running` (never increments, never resets; 0 stays 0)
      if (running > 0) {
        runningUsedBridge = true;
      }
    } else {
      running = 0;
      runningUsedBridge = false;
    }

    if (d === safeAnchor) {
      runningAtAnchor = running;
      usedBridgeAtAnchor = runningUsedBridge;
    }
  }

  const anchorRec = checkIns[safeAnchor];
  const anchorCompleted = hasValidSubjectCheckIn(anchorRec);
  const isAnchorHoliday = isHolidayBridgeDate(safeAnchor);
  const isAnchorProtected = Boolean(
    isAnchorHoliday && anchorRec?.flexProtected && !anchorCompleted
  );

  // Pending today rule: if anchorDate has not yet completed a subject (and isn't explicitly marked protected),
  // keep showing prior active streak (including holiday bridge chain) so UI doesn't flash 0.
  let currentStreak = runningAtAnchor;
  let pendingToday = false;
  let activeStreakUsedBridge = usedBridgeAtAnchor;
  if (!anchorCompleted && !isAnchorProtected && runningBeforeAnchor > 0) {
    currentStreak = runningBeforeAnchor;
    pendingToday = true;
    activeStreakUsedBridge = usedBridgeBeforeAnchor;
  }

  const holidayBridgeActive =
    (isAnchorHoliday && (isAnchorProtected || runningBeforeAnchor > 0)) ||
    (safeAnchor > CHUNJIE_DATE && currentStreak > 0 && activeStreakUsedBridge);

  // Aggregate totals, XP, and badge metrics across all recorded checkIns
  let totalCheckInDays = 0;
  let totalSubjectCompletions = 0;
  let totalFocusMinutes = 0;
  let totalXp = 0;
  let winterCheckInDays = 0;
  let wpsDays = 0;
  let cet6Days = 0;
  let fullStarDays = 0;
  let noteCount = 0;

  for (const [dateStr, rec] of Object.entries(checkIns)) {
    if (!rec || dateStr < PLAN_MIN_DATE || dateStr > PLAN_MAX_DATE) continue;

    const completedCount = rec.completedSubjects.length;
    const focusMins = Math.max(0, rec.focusMinutes ?? 0);
    totalFocusMinutes += focusMins;

    if (rec.note && rec.note.trim().length > 0) {
      noteCount += 1;
      totalXp += 5;
    }

    if (focusMins >= 5) {
      totalXp += 5 + Math.floor((focusMins - 5) / 15) * 5;
    }

    if (completedCount >= 1) {
      totalCheckInDays += 1;
      totalSubjectCompletions += completedCount;

      if (dateStr <= TRANSITION_END_DATE) {
        winterCheckInDays += 1;
      }
      if (rec.completedSubjects.includes('wps')) {
        wpsDays += 1;
      }
      if (rec.completedSubjects.includes('cet6')) {
        cet6Days += 1;
      }

      const bundle = resolveDayPlan(dateStr, 'auto');
      totalXp += completedCount * 10;

      // Extra +10 for mock/exam subject completions
      for (const task of bundle.tasks) {
        if (
          rec.completedSubjects.includes(task.subjectId) &&
          task.specialTags.some((t) => t.type === 'mock' || t.type === 'exam')
        ) {
          totalXp += 10;
        }
      }

      // Full-star bonus (+20) when all active subjects for that day are completed
      if (
        bundle.activeSubjectIds.length > 0 &&
        bundle.activeSubjectIds.every((id) => rec.completedSubjects.includes(id))
      ) {
        fullStarDays += 1;
        totalXp += 20;
      }
    } else if (isHolidayBridgeDate(dateStr) && rec.flexProtected) {
      // Gentle guardian reward for resting guilt-free with streak protection
      totalXp += 5;
    }
  }

  const levelInfo = computeCompanionLevel(totalXp);

  const chuxiOrChunjieActive =
    hasValidSubjectCheckIn(checkIns[CHUXI_DATE]) ||
    Boolean(checkIns[CHUXI_DATE]?.flexProtected) ||
    hasValidSubjectCheckIn(checkIns[CHUNJIE_DATE]) ||
    Boolean(checkIns[CHUNJIE_DATE]?.flexProtected);

  const wpsExamDone = Boolean(checkIns['2027-03-27']?.completedSubjects.includes('wps'));
  const cet6ExamDone = Boolean(checkIns['2027-06-12']?.completedSubjects.includes('cet6'));

  const badgeChecks: Record<string, { unlocked: boolean; progressLabel?: string }> = {
    first_star: {
      unlocked: totalCheckInDays >= 1,
      progressLabel: `${Math.min(totalCheckInDays, 1)}/1 天`,
    },
    winter_foundation: {
      unlocked: winterCheckInDays >= 10,
      progressLabel: `${Math.min(winterCheckInDays, 10)}/10 天`,
    },
    chuxi_guardian: {
      unlocked: chuxiOrChunjieActive,
      progressLabel: chuxiOrChunjieActive ? '已守护' : '待触发',
    },
    streak_7: {
      unlocked: longestStreak >= 7,
      progressLabel: `${Math.min(longestStreak, 7)}/7 天`,
    },
    streak_30: {
      unlocked: longestStreak >= 30,
      progressLabel: `${Math.min(longestStreak, 30)}/30 天`,
    },
    streak_100: {
      unlocked: longestStreak >= 100 || totalCheckInDays >= 100,
      progressLabel: `${Math.min(Math.max(longestStreak, totalCheckInDays), 100)}/100 天`,
    },
    wps_certified: {
      unlocked: wpsDays >= 10 || wpsExamDone,
      progressLabel: wpsExamDone ? '正考打卡达成' : `${Math.min(wpsDays, 10)}/10 天`,
    },
    cet6_finisher: {
      unlocked: cet6Days >= 15 || cet6ExamDone,
      progressLabel: cet6ExamDone ? '正考打卡达成' : `${Math.min(cet6Days, 15)}/15 天`,
    },
    full_star_day: {
      unlocked: fullStarDays >= 1,
      progressLabel: `${fullStarDays} 次满星`,
    },
    time_capsule_traveler: {
      unlocked: noteCount >= 1,
      progressLabel: `${noteCount} 条胶囊`,
    },
  };

  const badges: UnlockedBadge[] = BADGE_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: badgeChecks[def.id]?.unlocked ?? false,
    progressLabel: badgeChecks[def.id]?.progressLabel,
  }));

  return {
    anchorDate: safeAnchor,
    currentStreak,
    longestStreak,
    totalCheckInDays,
    totalSubjectCompletions,
    totalFocusMinutes,
    pendingToday,
    isAnchorProtected,
    holidayBridgeActive,
    totalXp,
    levelInfo,
    badges,
  };
}
