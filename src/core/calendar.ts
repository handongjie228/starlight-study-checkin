import { PLAN_MAX_DATE, PLAN_MIN_DATE } from '../data';

const MS_PER_DAY = 86_400_000;

export const WEEKDAY_CN = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatYMD(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function isValidDateStr(dateStr: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const ms = Date.UTC(year, month - 1, day);
  const dt = new Date(ms);
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseDateUTC(dateStr: string): {
  year: number;
  month: number;
  day: number;
  ms: number;
} {
  if (!isValidDateStr(dateStr)) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  return {
    year: y,
    month: m,
    day: d,
    ms: Date.UTC(y, m - 1, d),
  };
}

export function formatDateUTC(ms: number): string {
  const dt = new Date(ms);
  return formatYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(dateStr: string, deltaDays: number): string {
  const { ms } = parseDateUTC(dateStr);
  return formatDateUTC(ms + deltaDays * MS_PER_DAY);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const from = parseDateUTC(fromDateStr);
  const to = parseDateUTC(toDateStr);
  return Math.round((to.ms - from.ms) / MS_PER_DAY);
}

export function clampPlanDate(dateStr: string): string {
  if (!isValidDateStr(dateStr)) {
    return PLAN_MIN_DATE;
  }
  if (dateStr < PLAN_MIN_DATE) return PLAN_MIN_DATE;
  if (dateStr > PLAN_MAX_DATE) return PLAN_MAX_DATE;
  return dateStr;
}

/**
 * Only function allowed to inspect local wall-clock date components (`getFullYear`, `getMonth`, `getDate`).
 * Never uses `toISOString().slice(0, 10)` so UTC+8 midnight never shifts by 1 day.
 */
export function getDefaultAppDate(now: Date = new Date()): string {
  const localYmd = formatYMD(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return clampPlanDate(localYmd);
}

/**
 * Returns ISO weekday index: 0 = 周一, 1 = 周二, ..., 6 = 周日.
 */
export function getWeekdayIndex(dateStr: string): number {
  const { ms } = parseDateUTC(dateStr);
  const utcDay = new Date(ms).getUTCDay(); // 0 = Sun .. 6 = Sat
  return (utcDay + 6) % 7;
}

export function getWeekdayLabel(dateStr: string): string {
  return WEEKDAY_CN[getWeekdayIndex(dateStr)];
}

export function getMonthKey(dateStr: string): string {
  const { year, month } = parseDateUTC(dateStr);
  return `${year}-${pad2(month)}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getMonthDays(year: number, month: number): string[] {
  const count = getDaysInMonth(year, month);
  const days: string[] = [];
  for (let d = 1; d <= count; d += 1) {
    days.push(formatYMD(year, month, d));
  }
  return days;
}

export function shiftMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function listDateRange(startDate: string, endDate: string): string[] {
  if (startDate > endDate) return [];
  const total = diffDays(startDate, endDate);
  const out: string[] = [];
  for (let i = 0; i <= total; i += 1) {
    out.push(addDays(startDate, i));
  }
  return out;
}
