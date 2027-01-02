import { PLAN_MAX_DATE, PLAN_MIN_DATE, QUICK_KEY_DATES } from '../../data';
import type { ModePreference } from '../../types/plan';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

const MODE_OPTIONS: Array<{ id: ModePreference; label: string }> = [
  { id: 'auto', label: '自动阶段' },
  { id: 'winter', label: '寒假模式' },
  { id: 'semester', label: '开学并行' },
  { id: 'light_guard', label: '减压降档' },
];

const TAG_ICON: Record<string, string> = {
  start: '🚀',
  holiday: '🏮',
  mock: '📝',
  escort: '🛡️',
  exam: '🎯',
  chapter_test: '📘',
  review: '🔍',
  transition: '🔄',
  recording_milestone: '🎙️',
};

let quickDatesExpanded = true;

export function renderDateNavigator(container: HTMLElement, snap: AppSnapshot): void {
  const { plan, state } = snap;
  const isAtMin = plan.date <= PLAN_MIN_DATE;
  const isAtMax = plan.date >= PLAN_MAX_DATE;

  // Deduplicate quick dates so each [data-quick-date] is strictly unique in DOM
  const seenDates = new Set<string>();
  const uniqueQuickDates = QUICK_KEY_DATES.filter((item) => {
    if (seenDates.has(item.date)) return false;
    seenDates.add(item.date);
    return true;
  });

  const coreDates = uniqueQuickDates.filter((q) =>
    ['2027-01-19', '2027-02-05', '2027-02-06', '2027-02-12', '2027-02-15'].includes(q.date)
  );
  const examMockDates = uniqueQuickDates.filter(
    (q) => !['2027-01-19', '2027-02-05', '2027-02-06', '2027-02-12', '2027-02-15'].includes(q.date)
  );

  container.innerHTML = `
    <section class="sketch-card navigator-card" aria-label="日期定位与阶段切换">
      <div class="navigator-top">
        <div class="date-picker-group">
          <button
            type="button"
            class="pill-btn"
            data-action="prev-day"
            ${isAtMin ? 'disabled' : ''}
            aria-label="前一天"
          >◀ 前一日</button>

          <input
            type="date"
            class="date-input"
            data-testid="date-picker"
            min="${PLAN_MIN_DATE}"
            max="${PLAN_MAX_DATE}"
            value="${plan.date}"
            aria-label="选择学习计划日期"
          />

          <button
            type="button"
            class="pill-btn"
            data-action="next-day"
            ${isAtMax ? 'disabled' : ''}
            aria-label="后一天"
          >后一日 ▶</button>

          <span class="weekday-pill">${escapeHtml(plan.weekdayLabel)}</span>

          <button
            type="button"
            class="pill-btn"
            data-action="jump-default"
          >回到今日</button>
        </div>

        <div class="mode-switcher" data-testid="mode-switcher" role="group" aria-label="学习节奏模式切换">
          ${MODE_OPTIONS.map(
            (m) => `
              <button
                type="button"
                class="mode-btn ${state.modePreference === m.id ? 'active' : ''}"
                data-mode="${m.id}"
                aria-pressed="${state.modePreference === m.id ? 'true' : 'false'}"
              >${escapeHtml(m.label)}</button>
            `
          ).join('')}
        </div>
      </div>

      <div class="mode-banner">
        <strong>${escapeHtml(plan.modeLabel)}</strong>
        <span>· ${escapeHtml(plan.modeTip)}</span>
      </div>

      ${
        plan.specialTags.length > 0
          ? `
          <div class="special-tags-row" aria-label="当日特殊日程标识">
            ${plan.specialTags
              .map(
                (t) => `
                <span class="special-tag-badge" data-special-tag="${escapeHtml(t.type)}" title="${escapeHtml(t.detail ?? t.label)}">
                  <span aria-hidden="true">${TAG_ICON[t.type] ?? '✨'}</span>
                  <span>${escapeHtml(t.label)}${t.detail ? ` · ${escapeHtml(t.detail)}` : ''}</span>
                </span>
              `
              )
              .join('')}
          </div>
        `
          : ''
      }

      <div>
        <div style="font-size:0.8rem;font-weight:800;color:var(--ink-secondary);margin-bottom:6px;">
          📌 关键节点直达：
        </div>
        <div class="quick-dates-strip">
          ${coreDates
            .map(
              (q) => `
              <button
                type="button"
                class="quick-date-btn ${plan.date === q.date ? 'active' : ''}"
                data-quick-date="${q.date}"
                data-category="${q.category}"
                title="${escapeHtml(q.detail)}"
              >${escapeHtml(q.label)}</button>
            `
            )
            .join('')}
        </div>
      </div>

      <details data-quick-dates-details ${quickDatesExpanded ? 'open' : ''}>
        <summary style="cursor:pointer;font-size:0.8rem;font-weight:800;color:var(--ink-secondary);min-height:44px;display:flex;align-items:center;">
          🎯 模考日 / 护航日 / 正考与里程碑快捷直达（共 ${examMockDates.length} 项）
        </summary>
        <div class="quick-dates-strip" style="margin-top:6px;">
          ${examMockDates
            .map(
              (q) => `
              <button
                type="button"
                class="quick-date-btn ${plan.date === q.date ? 'active' : ''}"
                data-quick-date="${q.date}"
                data-category="${q.category}"
                title="${escapeHtml(q.detail)}"
              >${escapeHtml(q.label)}</button>
            `
            )
            .join('')}
        </div>
      </details>
    </section>
  `;

  container.querySelector<HTMLInputElement>('[data-testid="date-picker"]')?.addEventListener('change', (e) => {
    const val = (e.target as HTMLInputElement).value;
    if (val) appStore.setSelectedDate(val);
  });

  container.querySelector<HTMLButtonElement>('[data-action="prev-day"]')?.addEventListener('click', () => {
    appStore.shiftSelectedDate(-1);
  });

  container.querySelector<HTMLButtonElement>('[data-action="next-day"]')?.addEventListener('click', () => {
    appStore.shiftSelectedDate(1);
  });

  container.querySelector<HTMLButtonElement>('[data-action="jump-default"]')?.addEventListener('click', () => {
    appStore.jumpToDefaultDate();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode as ModePreference | undefined;
      if (mode) appStore.setModePreference(mode);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-quick-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetDate = btn.dataset.quickDate;
      if (targetDate) appStore.setSelectedDate(targetDate);
    });
  });

  container
    .querySelector<HTMLDetailsElement>('[data-quick-dates-details]')
    ?.addEventListener('toggle', (e) => {
      quickDatesExpanded = (e.currentTarget as HTMLDetailsElement).open;
    });
}
