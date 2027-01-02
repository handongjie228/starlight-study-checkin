import './ui/theme/tokens.css';
import './ui/theme/global.css';

import type { NavTab, StarlightAppState } from './types/state';
import {
  cleanupCompanionTimer,
  renderCompanionCard,
  syncCompanionTimerFromClock,
} from './ui/components/CompanionCard';
import { renderNavShell } from './ui/components/NavShell';
import { appStore, escapeHtml, type AppSnapshot } from './ui/state/appStore';
import { renderCalendarView } from './ui/views/CalendarView';
import { renderGrowthView } from './ui/views/GrowthView';
import { renderSettingsView, resetSettingsConfirmState } from './ui/views/SettingsView';
import { renderTodayView } from './ui/views/TodayView';

function triggerSparkleBurst(layer: HTMLElement): void {
  const icons = ['✨', '🌟', '⭐', '💫', '🌸'];
  layer.innerHTML = '';
  for (let i = 0; i < 14; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'sparkle-dot';
    dot.textContent = icons[i % icons.length];
    dot.style.left = `${12 + ((i * 73) % 76)}%`;
    dot.style.top = `${28 + ((i * 41) % 44)}%`;
    dot.style.animationDelay = `${(i % 5) * 0.06}s`;
    layer.appendChild(dot);
  }
  setTimeout(() => {
    layer.innerHTML = '';
  }, 1400);
}

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;

  root.innerHTML = `
    <div class="app-shell">
      <nav class="app-nav" aria-label="应用主导航"></nav>
      <main class="app-main"></main>
    </div>
    <div class="toast-stack" aria-live="polite"></div>
    <div class="sparkle-burst" aria-hidden="true"></div>
  `;

  const navEl = root.querySelector<HTMLElement>('.app-nav');
  const mainEl = root.querySelector<HTMLElement>('.app-main');
  const toastEl = root.querySelector<HTMLElement>('.toast-stack');
  const sparkleEl = root.querySelector<HTMLElement>('.sparkle-burst');

  if (!navEl || !mainEl || !toastEl || !sparkleEl) return;

  let activeCleanup: (() => void) | null = null;
  let lastSparkleNonce = 0;
  let lastState: StarlightAppState | null = null;
  let lastBounceNonce = -1;
  let lastNav: NavTab | null = null;

  const render = (snap: AppSnapshot) => {
    if (snap.toastMessage) {
      toastEl.innerHTML = `<div class="starlight-toast">${escapeHtml(snap.toastMessage)}</div>`;
    } else {
      toastEl.innerHTML = '';
    }

    if (snap.sparkleNonce > lastSparkleNonce) {
      lastSparkleNonce = snap.sparkleNonce;
      triggerSparkleBurst(sparkleEl);
    }

    const stateChanged = snap.state !== lastState || snap.companionBounceNonce !== lastBounceNonce;
    if (!stateChanged) return;

    // Fast path: tapping companion only updates companion slot without wiping TodayView form inputs/focus
    const isCompanionTapOnly =
      lastNav === 'today' &&
      snap.state.activeNav === 'today' &&
      lastState !== null &&
      snap.companionBounceNonce !== lastBounceNonce &&
      snap.state.selectedDate === lastState.selectedDate &&
      snap.state.modePreference === lastState.modePreference &&
      snap.state.checkIns === lastState.checkIns;

    if (isCompanionTapOnly) {
      lastState = snap.state;
      lastBounceNonce = snap.companionBounceNonce;
      const companionSlot = mainEl.querySelector<HTMLElement>('[data-slot="companion"]');
      if (companionSlot) {
        activeCleanup = renderCompanionCard(companionSlot, snap);
        return;
      }
    }

    const leavingToday = lastNav === 'today' && snap.state.activeNav !== 'today';
    const leavingSettings = lastNav === 'settings' && snap.state.activeNav !== 'settings';
    if (leavingSettings) {
      resetSettingsConfirmState();
    }

    if (leavingToday && activeCleanup) {
      // Do NOT pause running focus timer when switching tabs; only detach DOM ticker
      activeCleanup();
      activeCleanup = null;
    } else {
      cleanupCompanionTimer(false);
    }

    // Keep background focus timer synced on navigation transitions
    syncCompanionTimerFromClock();

    lastState = snap.state;
    lastBounceNonce = snap.companionBounceNonce;
    lastNav = snap.state.activeNav;

    renderNavShell(navEl, snap);

    switch (snap.state.activeNav) {
      case 'today':
        activeCleanup = renderTodayView(mainEl, snap);
        break;
      case 'calendar':
        activeCleanup = null;
        renderCalendarView(mainEl, snap);
        break;
      case 'growth':
        activeCleanup = null;
        renderGrowthView(mainEl, snap);
        break;
      case 'settings':
        activeCleanup = null;
        renderSettingsView(mainEl, snap);
        break;
    }
  };

  render(appStore.getSnapshot());
  appStore.subscribe(render);

  window.addEventListener('beforeunload', () => {
    cleanupCompanionTimer(true);
  });

  if ('serviceWorker' in navigator) {
    // Register promptly on startup so hashed assets are precached right away on first load
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Ignore service worker registration errors in unsupported/private contexts
    });
  }
}

bootstrap();
