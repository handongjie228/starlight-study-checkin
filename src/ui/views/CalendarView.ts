import {
  WEEKDAY_CN,
  getMonthDays,
  getWeekdayIndex,
  parseDateUTC,
  shiftMonth,
} from '../../core/calendar';
import { getCalendarDayMarkers, resolveDayPlan } from '../../core/planResolver';
import { PLAN_MAX_DATE, PLAN_MIN_DATE, QUICK_KEY_DATES } from '../../data';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

let viewYear: number | null = null;
let viewMonth: number | null = null;
let lastTrackedSelectedDate = '';

const QUICK_MONTHS = [
  { year: 2027, month: 1, label: '2027.01 启动' },
  { year: 2027, month: 2, label: '2027.02 春节&开学' },
  { year: 2027, month: 3, label: '2027.03 WPS正考' },
  { year: 2027, month: 4, label: '2027.04 期中推进' },
  { year: 2027, month: 5, label: '2027.05 模考冲刺' },
  { year: 2027, month: 6, label: '2027.06 六级&期末' },
  { year: 2028, month: 6, label: '2028.06 两年半前' },
  { year: 2030, month: 6, label: '2030.06 毕业收官' },
];

export function renderCalendarView(container: HTMLElement, snap: AppSnapshot): void {
  const { state } = snap;
  if (viewYear === null || viewMonth === null || lastTrackedSelectedDate !== state.selectedDate) {
    const parsed = parseDateUTC(state.selectedDate);
    viewYear = parsed.year;
    viewMonth = parsed.month;
    lastTrackedSelectedDate = state.selectedDate;
  }

  const year = viewYear;
  const month = viewMonth;
  const days = getMonthDays(year, month);
  const firstWeekday = getWeekdayIndex(days[0]); // 0 = Mon .. 6 = Sun
  const monthStr = `${year}-${month < 10 ? `0${month}` : month}`;
  const isAtMinMonth = year === 2027 && month === 1;
  const isAtMaxMonth = year === 2030 && month === 6;

  const selectedBundle = resolveDayPlan(state.selectedDate, state.modePreference);
  const selectedRec = state.checkIns[state.selectedDate];

  container.innerHTML = `
    <div class="view-container">
      <section class="sketch-card">
        <div class="calendar-header">
          <div>
            <h2 style="margin:0;font-size:1.2rem;font-weight:900;">🗓️ 星光星图日历 · ${monthStr}</h2>
            <p style="margin:4px 0 0;font-size:0.84rem;color:var(--ink-secondary);">
              🌟 全科满星 · ✨ 部分完成 · 🏮 除夕/春节 · 📝 模考 · 🛡️ 护航 · 🎯 正考 · 🎙️ 口语录音
            </p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="pill-btn" data-cal-shift="-1" ${isAtMinMonth ? 'disabled' : ''}>◀ 上个月</button>
            <button type="button" class="pill-btn" data-cal-shift="1" ${isAtMaxMonth ? 'disabled' : ''}>下个月 ▶</button>
          </div>
        </div>

        <div class="quick-dates-strip" style="margin:12px 0;">
          ${QUICK_MONTHS.map(
            (qm) => `
            <button
              type="button"
              class="quick-date-btn ${qm.year === year && qm.month === month ? 'active' : ''}"
              data-jump-year="${qm.year}"
              data-jump-month="${qm.month}"
            >${qm.label}</button>
          `
          ).join('')}
        </div>

        <div class="calendar-grid-weekdays" style="margin-bottom:6px;">
          ${WEEKDAY_CN.map((w) => `<div>${w}</div>`).join('')}
        </div>

        <div class="calendar-grid">
          ${Array.from({ length: firstWeekday })
            .map(() => `<div class="cal-day-cell empty" aria-hidden="true"></div>`)
            .join('')}

          ${days
            .map((d) => {
              const outOfRange = d < PLAN_MIN_DATE || d > PLAN_MAX_DATE;
              const dayNum = Number(d.slice(8, 10));
              const rec = state.checkIns[d];
              const markers = getCalendarDayMarkers(d);
              const doneCount = rec?.completedSubjects.length ?? 0;

              let starClass = '';
              let statusBadge = '';
              if (!outOfRange) {
                if (rec?.flexProtected && doneCount === 0) {
                  starClass = 'protected-day';
                  statusBadge = '🛡️';
                } else if (doneCount > 0) {
                  const bundle = resolveDayPlan(d, 'auto');
                  const isFull =
                    bundle.activeSubjectIds.length > 0 &&
                    bundle.activeSubjectIds.every((id) => rec?.completedSubjects.includes(id));
                  starClass = isFull ? 'full-star' : 'partial-star';
                  statusBadge = isFull ? '🌟' : '✨';
                }
              }

              const markerIcons = [
                statusBadge,
                markers.isHoliday ? '🏮' : '',
                markers.hasExam ? '🎯' : '',
                markers.hasMock ? '📝' : '',
                markers.hasEscort ? '🛡️' : '',
                markers.hasChapterTest ? '📘' : '',
                markers.hasRecordingMilestone ? '🎙️' : '',
              ]
                .filter(Boolean)
                .slice(0, 5)
                .join('');

              return `
                <button
                  type="button"
                  class="cal-day-cell ${starClass} ${d === state.selectedDate ? 'selected' : ''}"
                  data-cal-date="${d}"
                  ${outOfRange ? 'disabled style="opacity:0.35;"' : ''}
                  aria-label="${d}"
                >
                  <span>${dayNum}</span>
                  <span class="cal-day-badges">${markerIcons || '·'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>

      <section class="sketch-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;font-weight:900;">
              📌 已选日期：${selectedBundle.date}（${selectedBundle.weekdayLabel} · ${escapeHtml(selectedBundle.modeLabel)}）
            </h3>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--ink-secondary);">
              已打卡科目：${
                selectedRec?.completedSubjects.length
                  ? `${selectedRec.completedSubjects.join('、')}`
                  : selectedRec?.flexProtected
                  ? '已开启春节连胜保护'
                  : '暂无打卡记录'
              }
            </p>
          </div>

          <button type="button" class="pill-btn primary" data-action="go-today-from-cal">
            ✨ 去今日视图打卡 & 查看详情 →
          </button>
        </div>

        ${
          selectedBundle.specialTags.length > 0
            ? `
            <div class="special-tags-row" style="margin-top:10px;">
              ${selectedBundle.specialTags
                .map(
                  (t) => `
                  <span class="special-tag-badge" data-special-tag="${escapeHtml(t.type)}">
                    ${escapeHtml(t.label)}${t.detail ? ` · ${escapeHtml(t.detail)}` : ''}
                  </span>
                `
                )
                .join('')}
            </div>
          `
            : ''
        }

        <div class="task-fields" style="margin-top:12px;">
          ${selectedBundle.tasks
            .map(
              (t) => `
              <div class="task-field-row">
                <span class="task-field-label">${escapeHtml(t.shortName)}：</span>
                <span>${escapeHtml(t.headline)}（${escapeHtml(t.recommendedDuration)}）</span>
              </div>
            `
            )
            .join('')}
        </div>
      </section>

      <section class="soft-card">
        <h3 style="margin:0 0 10px;font-size:1rem;font-weight:900;">🗺️ 2027–2030 全部关键模考 / 护航 / 节日节点一览</h3>
        <div class="quick-dates-strip">
          ${QUICK_KEY_DATES.map(
            (q) => `
            <button
              type="button"
              class="quick-date-btn ${state.selectedDate === q.date ? 'active' : ''}"
              data-cal-jump-date="${q.date}"
              data-category="${q.category}"
              title="${escapeHtml(q.detail)}"
            >${escapeHtml(q.label)}</button>
          `
          ).join('')}
        </div>
      </section>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-cal-shift]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.calShift);
      const next = shiftMonth(year, month, delta);
      const nextKey = `${next.year}-${next.month < 10 ? `0${next.month}` : next.month}`;
      if (nextKey >= '2027-01' && nextKey <= '2030-06') {
        viewYear = next.year;
        viewMonth = next.month;
        renderCalendarView(container, appStore.getSnapshot());
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-jump-year]').forEach((btn) => {
    btn.addEventListener('click', () => {
      viewYear = Number(btn.dataset.jumpYear);
      viewMonth = Number(btn.dataset.jumpMonth);
      renderCalendarView(container, appStore.getSnapshot());
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cal-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.calDate;
      if (d) {
        appStore.setSelectedDate(d);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-cal-jump-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.calJumpDate;
      if (d) {
        const p = parseDateUTC(d);
        viewYear = p.year;
        viewMonth = p.month;
        appStore.setSelectedDate(d);
      }
    });
  });

  container
    .querySelector<HTMLButtonElement>('[data-action="go-today-from-cal"]')
    ?.addEventListener('click', () => {
      appStore.setActiveNav('today');
    });
}
