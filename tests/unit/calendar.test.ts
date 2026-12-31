import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDays,
  clampPlanDate,
  diffDays,
  formatDateUTC,
  getDaysInMonth,
  getDefaultAppDate,
  getMonthDays,
  getMonthKey,
  getWeekdayIndex,
  getWeekdayLabel,
  isValidDateStr,
  listDateRange,
  parseDateUTC,
  shiftMonth,
} from '../../src/core/calendar';

test('isValidDateStr validates Gregorian calendar dates including leap years', () => {
  assert.equal(isValidDateStr('2027-01-19'), true);
  assert.equal(isValidDateStr('2028-02-29'), true); // 2028 is leap year
  assert.equal(isValidDateStr('2027-02-29'), false); // 2027 is non-leap
  assert.equal(isValidDateStr('2027-04-31'), false);
  assert.equal(isValidDateStr('2027-13-01'), false);
  assert.equal(isValidDateStr('2027/01/19'), false);
  assert.equal(isValidDateStr('invalid'), false);
});

test('getDefaultAppDate clamps before/in-range/after dates using local wall-clock time (no UTC+8 shift)', () => {
  // Before plan start -> clamped to 2027-01-19
  assert.equal(getDefaultAppDate(new Date(2026, 11, 30, 23, 55, 0)), '2027-01-19');
  assert.equal(getDefaultAppDate(new Date(2027, 0, 18, 23, 59, 59)), '2027-01-19');

  // Local midnight edge (00:15 AM local time would become previous day in UTC if toISOString() were used in UTC+8)
  assert.equal(getDefaultAppDate(new Date(2027, 0, 19, 0, 15, 0)), '2027-01-19');
  assert.equal(getDefaultAppDate(new Date(2027, 1, 5, 0, 10, 0)), '2027-02-05');
  assert.equal(getDefaultAppDate(new Date(2027, 1, 5, 23, 59, 0)), '2027-02-05');
  assert.equal(getDefaultAppDate(new Date(2028, 1, 29, 0, 5, 0)), '2028-02-29');

  // In-range end boundary
  assert.equal(getDefaultAppDate(new Date(2030, 5, 30, 23, 50, 0)), '2030-06-30');

  // After plan end -> clamped to 2030-06-30
  assert.equal(getDefaultAppDate(new Date(2030, 6, 1, 0, 5, 0)), '2030-06-30');
  assert.equal(getDefaultAppDate(new Date(2032, 0, 1, 12, 0, 0)), '2030-06-30');
});

test('clampPlanDate enforces [2027-01-19, 2030-06-30]', () => {
  assert.equal(clampPlanDate('2026-12-31'), '2027-01-19');
  assert.equal(clampPlanDate('2027-01-19'), '2027-01-19');
  assert.equal(clampPlanDate('2028-05-01'), '2028-05-01');
  assert.equal(clampPlanDate('2030-06-30'), '2030-06-30');
  assert.equal(clampPlanDate('2031-01-01'), '2030-06-30');
  assert.equal(clampPlanDate('bad-date'), '2027-01-19');
});

test('addDays and diffDays step cleanly across month, year, and leap boundaries', () => {
  assert.equal(addDays('2027-01-19', 0), '2027-01-19');
  assert.equal(addDays('2027-01-31', 1), '2027-02-01');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2028-02-29', 1), '2028-03-01');
  assert.equal(addDays('2027-12-31', 1), '2028-01-01');
  assert.equal(addDays('2027-02-06', -1), '2027-02-05');

  assert.equal(diffDays('2027-01-19', '2027-01-19'), 0);
  assert.equal(diffDays('2027-01-19', '2027-02-12'), 24);
  assert.equal(diffDays('2027-01-19', '2027-03-27'), 67); // 68 days inclusive
  assert.equal(diffDays('2027-01-19', '2027-06-12'), 144); // 145 days inclusive
  assert.equal(diffDays('2027-01-19', '2027-06-27'), 159); // 160 days inclusive
  assert.equal(diffDays('2027-01-19', '2030-06-30'), 1258); // 1259 days inclusive

  const parsed = parseDateUTC('2028-02-29');
  assert.equal(formatDateUTC(parsed.ms), '2028-02-29');
  assert.equal(listDateRange('2027-01-19', '2030-06-30').length, 1259);
  assert.equal(listDateRange('2027-02-10', '2027-02-05').length, 0);
});

test('getWeekdayIndex and getWeekdayLabel match exact calendar days', () => {
  // 2027-01-19 is Tuesday -> index 1
  assert.equal(getWeekdayIndex('2027-01-19'), 1);
  assert.equal(getWeekdayLabel('2027-01-19'), '周二');

  // 2027-02-05 (除夕) is Friday -> index 4
  assert.equal(getWeekdayIndex('2027-02-05'), 4);
  assert.equal(getWeekdayLabel('2027-02-05'), '周五');

  // 2027-02-06 (春节) is Saturday -> index 5
  assert.equal(getWeekdayIndex('2027-02-06'), 5);
  assert.equal(getWeekdayLabel('2027-02-06'), '周六');

  // 2027-02-15 (开学) is Monday -> index 0
  assert.equal(getWeekdayIndex('2027-02-15'), 0);
  assert.equal(getWeekdayLabel('2027-02-15'), '周一');

  // 2027-06-27 is Sunday -> index 6
  assert.equal(getWeekdayIndex('2027-06-27'), 6);
  assert.equal(getWeekdayLabel('2027-06-27'), '周日');
});

test('getMonthDays, getDaysInMonth, getMonthKey, and shiftMonth handle leap year 2028-02', () => {
  assert.equal(getDaysInMonth(2027, 2), 28);
  assert.equal(getDaysInMonth(2028, 2), 29);

  const feb2028 = getMonthDays(2028, 2);
  assert.equal(feb2028.length, 29);
  assert.equal(feb2028[0], '2028-02-01');
  assert.equal(feb2028[28], '2028-02-29');

  const feb2027 = getMonthDays(2027, 2);
  assert.equal(feb2027.length, 28);
  assert.equal(feb2027[27], '2027-02-28');

  assert.equal(getMonthKey('2028-02-29'), '2028-02');
  assert.deepEqual(shiftMonth(2027, 1, -1), { year: 2026, month: 12 });
  assert.deepEqual(shiftMonth(2027, 12, 1), { year: 2028, month: 1 });
  assert.deepEqual(shiftMonth(2028, 1, 1), { year: 2028, month: 2 });
});
