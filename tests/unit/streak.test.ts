import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays } from '../../src/core/calendar';
import { computeStreak } from '../../src/core/streak';
import type { SubjectId } from '../../src/types/plan';
import type { DayCheckIn } from '../../src/types/state';

function makeCheckIn(
  date: string,
  completedSubjects: SubjectId[],
  extra: Partial<DayCheckIn> = {}
): DayCheckIn {
  return {
    date,
    completedSubjects,
    ...extra,
  };
}

function seedContinuousDays(startDate: string, count: number, subjects: SubjectId[] = ['gaoshu']): Record<string, DayCheckIn> {
  const map: Record<string, DayCheckIn> = {};
  for (let i = 0; i < count; i += 1) {
    const d = addDays(startDate, i);
    map[d] = makeCheckIn(d, subjects);
  }
  return map;
}

test('normal day check-in counts >=1 subject as +1 streak and grants +20 full-star bonus XP', () => {
  const partial = computeStreak(
    {
      '2027-01-19': makeCheckIn('2027-01-19', ['gaoshu']),
    },
    '2027-01-19'
  );
  assert.equal(partial.currentStreak, 1);
  assert.equal(partial.longestStreak, 1);
  assert.equal(partial.totalCheckInDays, 1);
  assert.equal(partial.totalXp, 10); // 1 subject * 10
  assert.equal(partial.badges.find((b) => b.id === 'first_star')?.unlocked, true);
  assert.equal(partial.badges.find((b) => b.id === 'full_star_day')?.unlocked, false);

  const fullStar = computeStreak(
    {
      '2027-01-19': makeCheckIn('2027-01-19', ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking']),
    },
    '2027-01-19'
  );
  assert.equal(fullStar.currentStreak, 1);
  // 5 * 10 + 20 full-star bonus = 70 XP
  assert.equal(fullStar.totalXp, 70);
  assert.equal(fullStar.badges.find((b) => b.id === 'full_star_day')?.unlocked, true);
});

test('2027-02-05 (除夕) & 2027-02-06 (春节) flex protection preserves N=17 and resumes to N+1=18 on 02-07', () => {
  // 2027-01-19 .. 2027-02-04 = 17 days
  const checkIns = seedContinuousDays('2027-01-19', 17, ['cet6']);
  checkIns['2027-02-05'] = makeCheckIn('2027-02-05', [], { flexProtected: true });

  const atChuxi = computeStreak(checkIns, '2027-02-05');
  assert.equal(atChuxi.currentStreak, 17);
  assert.equal(atChuxi.isAnchorProtected, true);
  assert.equal(atChuxi.holidayBridgeActive, true);
  assert.equal(atChuxi.badges.find((b) => b.id === 'chuxi_guardian')?.unlocked, true);

  checkIns['2027-02-06'] = makeCheckIn('2027-02-06', [], { flexProtected: true });
  const atChunjie = computeStreak(checkIns, '2027-02-06');
  assert.equal(atChunjie.currentStreak, 17);
  assert.equal(atChunjie.isAnchorProtected, true);
  assert.equal(atChunjie.holidayBridgeActive, true);

  checkIns['2027-02-07'] = makeCheckIn('2027-02-07', ['speaking']);
  const atFeb7 = computeStreak(checkIns, '2027-02-07');
  assert.equal(atFeb7.currentStreak, 18);
  assert.equal(atFeb7.longestStreak, 18);
  assert.equal(atFeb7.holidayBridgeActive, true);
});

test('2027-02-05 light-study check-in increments streak to N+1=18, then 02-06 flexProtected keeps 18, and 02-07 becomes 19', () => {
  const checkIns = seedContinuousDays('2027-01-19', 17, ['gaoshu']);
  checkIns['2027-02-05'] = makeCheckIn('2027-02-05', ['speaking']);

  const atChuxi = computeStreak(checkIns, '2027-02-05');
  assert.equal(atChuxi.currentStreak, 18);
  assert.equal(atChuxi.isAnchorProtected, false);

  checkIns['2027-02-06'] = makeCheckIn('2027-02-06', [], { flexProtected: true });
  const atChunjie = computeStreak(checkIns, '2027-02-06');
  assert.equal(atChunjie.currentStreak, 18);
  assert.equal(atChunjie.isAnchorProtected, true);

  checkIns['2027-02-07'] = makeCheckIn('2027-02-07', ['cet6']);
  const atFeb7 = computeStreak(checkIns, '2027-02-07');
  assert.equal(atFeb7.currentStreak, 19);
});

test('holidayBridge preserves streak on 02-07 even without explicit clicks on 02-05 and 02-06', () => {
  const checkIns = seedContinuousDays('2027-01-19', 17, ['wps']);
  checkIns['2027-02-07'] = makeCheckIn('2027-02-07', ['wps']);

  const atFeb7 = computeStreak(checkIns, '2027-02-07');
  assert.equal(atFeb7.currentStreak, 18);
  assert.equal(atFeb7.holidayBridgeActive, true);
});

test('prior streak N=0 with flexProtected:true stays 0 (no phantom streak inflation)', () => {
  const atChuxi = computeStreak(
    {
      '2027-02-05': makeCheckIn('2027-02-05', [], { flexProtected: true }),
    },
    '2027-02-05'
  );
  assert.equal(atChuxi.currentStreak, 0);
  assert.equal(atChuxi.longestStreak, 0);
  assert.equal(atChuxi.isAnchorProtected, true);
  assert.equal(atChuxi.badges.find((b) => b.id === 'chuxi_guardian')?.unlocked, true);
});

test('pendingToday preserves prior streak before today first check-in and resets only after missed normal day', () => {
  const checkIns = seedContinuousDays('2027-01-19', 17, ['gaoshu']);

  // Anchor at 02-05 before any click -> pendingToday keeps 17
  const pendingChuxi = computeStreak(checkIns, '2027-02-05');
  assert.equal(pendingChuxi.currentStreak, 17);
  assert.equal(pendingChuxi.pendingToday, true);

  // Anchor at 02-07 before any click -> still keeps 17 via holidayBridge
  const pendingFeb7 = computeStreak(checkIns, '2027-02-07');
  assert.equal(pendingFeb7.currentStreak, 17);
  assert.equal(pendingFeb7.pendingToday, true);

  // Anchor at 02-08 when 02-07 was missed (normal day!) -> streak breaks to 0
  const missedFeb7 = computeStreak(checkIns, '2027-02-08');
  assert.equal(missedFeb7.currentStreak, 0);
  assert.equal(missedFeb7.pendingToday, false);
  assert.equal(missedFeb7.longestStreak, 17);
});

test('level progression and milestone badges unlock accurately across long-term usage', () => {
  // 25 days continuous (2027-01-19 .. 2027-02-12) with 3 subjects + 1 mock + 1 note + 25m focus
  const checkIns = seedContinuousDays('2027-01-19', 25, ['gaoshu', 'cet6', 'wps']);
  checkIns['2027-02-01'] = makeCheckIn('2027-02-01', ['gaoshu', 'cet6', 'wps'], {
    focusMinutes: 35,
    note: '六级模考 1 完成，记入时间胶囊！',
  });

  const summary = computeStreak(checkIns, '2027-02-12');
  assert.equal(summary.currentStreak, 25);
  assert.equal(summary.longestStreak, 25);
  assert.equal(summary.totalFocusMinutes, 35);
  // XP: 25*30 = 750 + 10 (cet6 mock 02-01) + 5 (note) + 15 (35m focus: 5 + floor(30/15)*5) = 780 -> Lv.3 (>= 500)
  assert.equal(summary.totalXp, 780);
  assert.equal(summary.levelInfo.level, 3);
  assert.equal(summary.levelInfo.title, '银河领航');

  const unlockedIds = new Set(summary.badges.filter((b) => b.unlocked).map((b) => b.id));
  assert.equal(unlockedIds.has('first_star'), true);
  assert.equal(unlockedIds.has('winter_foundation'), true);
  assert.equal(unlockedIds.has('chuxi_guardian'), true);
  assert.equal(unlockedIds.has('streak_7'), true);
  assert.equal(unlockedIds.has('wps_certified'), true);
  assert.equal(unlockedIds.has('cet6_finisher'), true);
  assert.equal(unlockedIds.has('time_capsule_traveler'), true);
  assert.equal(unlockedIds.has('streak_30'), false);
});

test('holidayBridgeActive stays false when streak breaks and is rebuilt later (e.g. 2030-06-30)', () => {
  const checkIns: Record<string, DayCheckIn> = {
    '2027-02-04': makeCheckIn('2027-02-04', ['gaoshu']),
    '2027-02-07': makeCheckIn('2027-02-07', ['gaoshu']),
    '2030-06-29': makeCheckIn('2030-06-29', ['speaking']),
    '2030-06-30': makeCheckIn('2030-06-30', ['speaking']),
  };

  const atFeb7 = computeStreak(checkIns, '2027-02-07');
  assert.equal(atFeb7.currentStreak, 2);
  assert.equal(atFeb7.holidayBridgeActive, true);

  const atEnd = computeStreak(checkIns, '2030-06-30');
  assert.equal(atEnd.currentStreak, 2);
  assert.equal(atEnd.holidayBridgeActive, false);
});
