import type { NavTab } from '../../types/state';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

interface NavItemDef {
  id: NavTab;
  testId: string;
  icon: string;
  label: string;
}

const NAV_ITEMS: NavItemDef[] = [
  { id: 'today', testId: 'nav-today', icon: '✨', label: '今日打卡' },
  { id: 'calendar', testId: 'nav-calendar', icon: '🗓️', label: '星图日历' },
  { id: 'growth', testId: 'nav-growth', icon: '🌱', label: '成长胶囊' },
  { id: 'settings', testId: 'nav-settings', icon: '⚙️', label: '备份设置' },
];

export function renderNavShell(container: HTMLElement, snap: AppSnapshot): void {
  const { state, streak } = snap;
  const activeNav = state.activeNav;

  container.innerHTML = `
    <div class="brand-header">
      <div class="brand-logo-badge" aria-hidden="true">🌟</div>
      <div>
        <div class="brand-title">星光五线打卡</div>
        <div class="brand-subtitle">小星陪你 · 2027–2030</div>
      </div>
    </div>

    <div class="nav-list" role="tablist" aria-label="主导航">
      ${NAV_ITEMS.map(
        (item) => `
          <button
            type="button"
            class="nav-item ${activeNav === item.id ? 'active' : ''}"
            data-testid="${item.testId}"
            data-nav="${item.id}"
            aria-current="${activeNav === item.id ? 'page' : 'false'}"
          >
            <span class="nav-icon" aria-hidden="true">${item.icon}</span>
            <span>${escapeHtml(item.label)}</span>
          </button>
        `
      ).join('')}
    </div>

    <div class="sidebar-footer-card">
      <div class="sidebar-footer-row">
        <span>Lv.${streak.levelInfo.level} ${escapeHtml(streak.levelInfo.title)}</span>
        <span>${streak.totalXp} XP</span>
      </div>
      <div>🔥 连胜 ${streak.currentStreak} 天 · 最长 ${streak.longestStreak} 天</div>
      <div>📅 累计有效打卡 ${streak.totalCheckInDays} 天</div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav as NavTab | undefined;
      if (target) {
        appStore.setActiveNav(target);
      }
    });
  });
}
