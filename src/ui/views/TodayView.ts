import { renderCompanionCard } from '../components/CompanionCard';
import { renderDateNavigator } from '../components/DateNavigator';
import { renderSubjectTaskList } from '../components/SubjectTaskList';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

export function renderTodayView(container: HTMLElement, snap: AppSnapshot): () => void {
  const { plan, state } = snap;
  const existingNote = state.checkIns[plan.date]?.note ?? '';

  container.innerHTML = `
    <div class="view-container">
      <div data-slot="companion"></div>
      <div data-slot="navigator"></div>
      <div data-slot="tasks"></div>

      <section class="sketch-card capsule-quick-card" aria-label="今日复盘与时间胶囊寄语">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
          <h3 style="margin:0;font-size:1rem;font-weight:900;">💌 今日微复盘 & 2030 时间胶囊</h3>
          <span style="font-size:0.8rem;color:var(--ink-secondary);font-weight:700;">
            可记错因编码（高数 A/B/C/D · 六级 V/P/G/S/L）或写给未来自己的一句话（+5 XP）
          </span>
        </div>

        <div class="capsule-input-row">
          <input
            type="text"
            class="text-input"
            data-testid="capsule-note-input"
            placeholder="例如：高数第8章向量积方向搞清啦！/ 给 2030 年的自己：今天稳稳向前一步～"
            value="${escapeHtml(existingNote)}"
            aria-label="今日复盘或时间胶囊寄语"
            style="flex:1;min-width:220px;"
          />
          <button
            type="button"
            class="pill-btn primary"
            data-testid="capsule-save-btn"
          >
            💾 保存胶囊寄语
          </button>
        </div>
      </section>
    </div>
  `;

  const companionSlot = container.querySelector<HTMLElement>('[data-slot="companion"]');
  const navigatorSlot = container.querySelector<HTMLElement>('[data-slot="navigator"]');
  const tasksSlot = container.querySelector<HTMLElement>('[data-slot="tasks"]');

  let cleanupCompanion: (() => void) | null = null;
  if (companionSlot) {
    cleanupCompanion = renderCompanionCard(companionSlot, snap);
  }
  if (navigatorSlot) {
    renderDateNavigator(navigatorSlot, snap);
  }
  if (tasksSlot) {
    renderSubjectTaskList(tasksSlot, snap);
  }

  const noteInput = container.querySelector<HTMLInputElement>('[data-testid="capsule-note-input"]');
  const saveBtn = container.querySelector<HTMLButtonElement>('[data-testid="capsule-save-btn"]');

  const handleSave = () => {
    if (noteInput) {
      appStore.saveDayNote(noteInput.value, plan.date);
    }
  };

  saveBtn?.addEventListener('click', handleSave);
  noteInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  });

  return () => {
    cleanupCompanion?.();
  };
}
