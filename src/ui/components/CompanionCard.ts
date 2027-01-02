import { CHUXI_DATE, CHUNJIE_DATE, PLAN_MIN_DATE, STARLIGHT_ISLAND_URL } from '../../data';
import type { SubjectId } from '../../types/plan';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

const TAP_LINES = [
  '喵呜～摸摸头！今天哪怕只推进 1 个小任务，星光也在悄悄积攒哦 ✨',
  '小星随时都在！启动最难的那 5 分钟，剩下的交给我们一起搞定 (๑•̀ㅂ•́)و✧',
  '记得喝口水、伸个懒腰～五线齐进，我们在 2030 年的星海顶峰相见！',
  '去「星光英语岛」聊两句吧，今日口语的启动摩擦力会瞬间变成零呢 🏝️',
  '就算遇到选修课高峰或春节团圆，我们也有护航和连胜保护，不用害怕断线 🌟',
];

interface FocusTimerState {
  presetMinutes: 5 | 15 | 25;
  remainingSeconds: number;
  running: boolean;
  endAt: number | null;
  startedDate: string | null;
  completedPromptMinutes: number | null;
  completedDate: string | null;
}

const focusState: FocusTimerState = {
  presetMinutes: 25,
  remainingSeconds: 25 * 60,
  running: false,
  endAt: null,
  startedDate: null,
  completedPromptMinutes: null,
  completedDate: null,
};

let focusIntervalId: ReturnType<typeof setInterval> | null = null;
let activeClockContainer: HTMLElement | null = null;
let visibilityBound = false;

function finishFocusSession(): void {
  const completedMins = focusState.presetMinutes;
  const targetDate = focusState.startedDate ?? appStore.getSnapshot().plan.date;
  cleanupCompanionTimer(true);
  focusState.remainingSeconds = focusState.presetMinutes * 60;
  focusState.completedPromptMinutes = completedMins;
  focusState.completedDate = targetDate;
  appStore.recordFocusSession(completedMins, undefined, targetDate);
}

/**
 * Recompute remaining time from wall-clock `endAt` so iOS Safari lock-screen / background throttling
 * never causes timer drift, and switching tabs keeps the countdown accurate.
 */
export function syncCompanionTimerFromClock(): void {
  if (!focusState.running || focusState.endAt === null) {
    return;
  }
  const remaining = Math.max(0, Math.ceil((focusState.endAt - Date.now()) / 1000));
  focusState.remainingSeconds = remaining;

  if (activeClockContainer) {
    const clockEl = activeClockContainer.querySelector<HTMLElement>('[data-focus-clock]');
    if (clockEl) {
      clockEl.textContent = formatClock(remaining);
    }
  }

  if (remaining <= 0) {
    finishFocusSession();
  }
}

function ensureVisibilitySyncBound(): void {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncCompanionTimerFromClock();
    }
  });
}

export function cleanupCompanionTimer(pauseTimer = false): void {
  if (focusIntervalId !== null) {
    clearInterval(focusIntervalId);
    focusIntervalId = null;
  }
  activeClockContainer = null;
  if (pauseTimer) {
    if (focusState.running && focusState.endAt !== null) {
      focusState.remainingSeconds = Math.max(0, Math.ceil((focusState.endAt - Date.now()) / 1000));
    }
    focusState.running = false;
    focusState.endAt = null;
  }
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const mm = mins < 10 ? `0${mins}` : `${mins}`;
  const ss = secs < 10 ? `0${secs}` : `${secs}`;
  return `${mm}:${ss}`;
}

function buildContextDialogue(snap: AppSnapshot): string {
  const { plan, state, streak, companionTapIndex } = snap;
  if (companionTapIndex >= 0) {
    return TAP_LINES[companionTapIndex % TAP_LINES.length];
  }

  if (focusState.running) {
    return `⏱️ 嘘——小星正在陪你安静专注（${focusState.presetMinutes} 分钟），切去查日历或锁屏也不会中断计时哦！`;
  }

  const dayRecord = state.checkIns[plan.date];
  const completedCount = dayRecord?.completedSubjects.length ?? 0;
  const activeTotal = plan.activeSubjectIds.length;
  const allActiveDone =
    activeTotal > 0 &&
    plan.activeSubjectIds.every((id) => dayRecord?.completedSubjects.includes(id));

  if (allActiveDone) {
    return '🌟 哇！今天全部活跃科目都满星通关啦！小星给你比个大大的星光赞，明天继续保持～';
  }

  if (plan.date === CHUXI_DATE || plan.date === CHUNJIE_DATE) {
    const selectedProtected = Boolean(dayRecord?.flexProtected && completedCount === 0);
    if (selectedProtected || streak.isAnchorProtected) {
      return `🏮 ${plan.holidayName}连胜保护已生效！原有 ${streak.currentStreak} 天连胜稳稳不断线，快去和家人吃顿团圆饭吧～`;
    }
    return `🧧 ${plan.holidayName}快乐！今天只安排了极轻的弹性小任务；想彻底休息也可以点击下方「开启连胜保护」哦～`;
  }

  if (plan.specialTags.some((t) => t.type === 'exam')) {
    return '🔥 今天是正考决战日！深呼吸、稳住节奏，平时 100 多天的积累都在替你护航，小星在考场外等你凯旋！';
  }

  if (plan.specialTags.some((t) => t.type === 'mock')) {
    return '📝 今天有模考任务！全真计时检验实战手感，做完记得把错因编码写进胶囊笔记里呀～';
  }

  if (plan.specialTags.some((t) => t.type === 'escort')) {
    return '🛡️ 今天触发了跨科护航日！主攻最重要的一科，其余科目自动降档轻学，稳稳不断线就是胜利！';
  }

  if (plan.date === PLAN_MIN_DATE && completedCount === 0) {
    return '✨ 来啦！2027.01.19 五线计划统一启动！先从任意 1 科或 5 分钟口语热身开始点亮第一颗星吧～';
  }

  if (completedCount > 0) {
    return `💫 今天已经点亮 ${completedCount}/${activeTotal} 科啦！小星的星光能量正在上涨，再挑一科试试看？`;
  }

  if (state.modePreference === 'light_guard') {
    return '🍃 当前处于「减压降档视图」：保住基础题和 5 分钟微习惯就算完美过关，不用给自己太大压力哦～';
  }

  return `✨ 今天是 ${plan.date}（${plan.weekdayLabel} · ${plan.modeLabel}）。小星已帮你备好今日任务清单，挑顺手的一科开张吧！`;
}

export function renderCompanionCard(container: HTMLElement, snap: AppSnapshot): () => void {
  ensureVisibilitySyncBound();
  // Always clear prior DOM interval without pausing running timer, then sync from wall clock
  cleanupCompanionTimer(false);
  syncCompanionTimerFromClock();

  const { state, streak, plan } = snap;
  const levelInfo = streak.levelInfo;
  const xpPercent = levelInfo.progressPercent;
  const xpNextLabel =
    levelInfo.nextLevelXp !== null
      ? `距离 Lv.${levelInfo.level + 1} 还差 ${Math.max(0, levelInfo.nextLevelXp - streak.totalXp)} XP`
      : '已达最高星海羁绊！';

  const dialogueText = buildContextDialogue(snap);
  const selectedRec = state.checkIns[plan.date];
  const isSelectedHolidayProtected =
    (plan.date === CHUXI_DATE || plan.date === CHUNJIE_DATE) &&
    Boolean(selectedRec?.flexProtected) &&
    (selectedRec?.completedSubjects.length ?? 0) === 0;

  const streakLabel =
    isSelectedHolidayProtected || streak.isAnchorProtected
      ? `🛡️ 春节保护中 · 连胜 ${streak.currentStreak} 天`
      : streak.holidayBridgeActive
      ? `🔥 连胜 ${streak.currentStreak} 天（含春节桥接）`
      : `🔥 连胜 ${streak.currentStreak} 天`;

  const activeSubjectOptions = plan.tasks.filter((t) => !t.isCompletedExam);

  container.innerHTML = `
    <section class="companion-stage" data-testid="companion-card" aria-label="星光猫耳女孩陪伴舞台">
      <div class="companion-avatar-wrap">
        <button
          type="button"
          class="companion-avatar-btn ${snap.companionBounceNonce > 0 ? 'tapped' : ''}"
          data-action="tap-companion"
          aria-label="点击和小星互动打气"
        >
          <img
            src="./assets/starlight-catgirl.jpg"
            alt="Q版星光猫耳女孩小星"
            class="companion-avatar-img"
            data-testid="companion-avatar"
          />
        </button>
        <span class="companion-tap-hint">点击摸摸小星 ✨</span>
      </div>

      <div class="companion-body">
        <div class="companion-top-row">
          <div class="companion-stats">
            <span class="stat-chip streak" data-testid="streak-days">${escapeHtml(streakLabel)}</span>
            <span class="stat-chip level" data-testid="companion-level">🌟 Lv.${levelInfo.level} ${escapeHtml(levelInfo.title)}</span>
            <span class="stat-chip xp" data-testid="starlight-xp">✨ ${streak.totalXp} XP</span>
          </div>

          <a
            href="${STARLIGHT_ISLAND_URL}"
            target="_blank"
            rel="noopener noreferrer"
            class="starlight-island-cta"
            data-testid="starlight-island-link"
          >
            🏝️ 打开星光英语岛 ↗
          </a>
        </div>

        <div class="companion-dialogue-bubble" data-testid="companion-dialogue">
          ${escapeHtml(dialogueText)}
        </div>

        <div class="companion-xp-bar-row">
          <span>羁绊进度 ${xpPercent}%</span>
          <div class="xp-track" role="progressbar" aria-valuenow="${xpPercent}" aria-valuemin="0" aria-valuemax="100">
            <div class="xp-fill" style="width: ${xpPercent}%"></div>
          </div>
          <span>${escapeHtml(xpNextLabel)}</span>
        </div>

        <div class="focus-timer-bar">
          <div class="focus-timer-controls">
            <span style="font-size:0.84rem;font-weight:800;">⏱️ 小星陪学计时：</span>
            ${([5, 15, 25] as const)
              .map(
                (mins) => `
                  <button
                    type="button"
                    class="focus-chip-btn ${focusState.presetMinutes === mins ? 'active-chip' : ''}"
                    data-focus-preset="${mins}"
                  >${mins}m</button>
                `
              )
              .join('')}
            <span class="focus-readout" data-focus-clock>${formatClock(focusState.remainingSeconds)}</span>
            <button
              type="button"
              class="focus-chip-btn ${focusState.running ? 'running' : ''}"
              data-action="toggle-focus"
            >${focusState.running ? '⏸ 暂停' : '▶ 开始专注'}</button>
            <button
              type="button"
              class="focus-chip-btn"
              data-action="reset-focus"
            >↺ 重置</button>
          </div>
          <span style="font-size:0.8rem;color:var(--ink-secondary);font-weight:700;">
            当日专注累计：${state.checkIns[plan.date]?.focusMinutes ?? 0} 分钟
          </span>
        </div>

        ${
          focusState.completedPromptMinutes !== null
            ? `
            <div class="mode-banner" style="background:var(--bg-tint-mint);justify-content:space-between;">
              <span>🎉 刚刚完成 <strong>${focusState.completedPromptMinutes} 分钟</strong> 专注（记入 ${escapeHtml(focusState.completedDate ?? plan.date)}）！要顺手勾选刚才学的那一科吗？</span>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${activeSubjectOptions
                  .map(
                    (t) => `
                    <button type="button" class="quick-date-btn" data-quick-complete="${t.subjectId}">
                      ✓ ${escapeHtml(t.shortName)}
                    </button>
                  `
                  )
                  .join('')}
                <button type="button" class="quick-date-btn" data-action="dismiss-focus-prompt">暂不勾选</button>
              </div>
            </div>
          `
            : ''
        }
      </div>
    </section>
  `;

  activeClockContainer = container;

  // Bind companion tap
  container
    .querySelector<HTMLButtonElement>('[data-action="tap-companion"]')
    ?.addEventListener('click', () => {
      appStore.tapCompanion();
    });

  // Bind focus preset buttons
  container.querySelectorAll<HTMLButtonElement>('[data-focus-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.focusPreset) as 5 | 15 | 25;
      if (mins === 5 || mins === 15 || mins === 25) {
        cleanupCompanionTimer(true);
        focusState.presetMinutes = mins;
        focusState.remainingSeconds = mins * 60;
        focusState.startedDate = null;
        focusState.completedPromptMinutes = null;
        focusState.completedDate = null;
        renderCompanionCard(container, appStore.getSnapshot());
      }
    });
  });

  // Bind focus reset
  container
    .querySelector<HTMLButtonElement>('[data-action="reset-focus"]')
    ?.addEventListener('click', () => {
      cleanupCompanionTimer(true);
      focusState.remainingSeconds = focusState.presetMinutes * 60;
      focusState.startedDate = null;
      focusState.completedPromptMinutes = null;
      focusState.completedDate = null;
      renderCompanionCard(container, appStore.getSnapshot());
    });

  // Bind quick complete subject from focus prompt
  container.querySelectorAll<HTMLButtonElement>('[data-quick-complete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subjectId = btn.dataset.quickComplete as SubjectId | undefined;
      const targetDate = focusState.completedDate ?? plan.date;
      focusState.completedPromptMinutes = null;
      focusState.completedDate = null;
      if (subjectId) {
        const alreadyDone =
          appStore.getSnapshot().state.checkIns[targetDate]?.completedSubjects.includes(subjectId) ??
          false;
        if (!alreadyDone) {
          appStore.toggleSubject(subjectId, targetDate);
        } else {
          renderCompanionCard(container, appStore.getSnapshot());
        }
      }
    });
  });

  container
    .querySelector<HTMLButtonElement>('[data-action="dismiss-focus-prompt"]')
    ?.addEventListener('click', () => {
      focusState.completedPromptMinutes = null;
      focusState.completedDate = null;
      renderCompanionCard(container, appStore.getSnapshot());
    });

  const startTicker = () => {
    cleanupCompanionTimer(false);
    activeClockContainer = container;
    focusState.running = true;
    if (focusState.endAt === null) {
      focusState.endAt = Date.now() + Math.max(1, focusState.remainingSeconds) * 1000;
    }
    if (!focusState.startedDate) {
      focusState.startedDate = plan.date;
    }
    focusIntervalId = setInterval(() => {
      if (!focusState.running) {
        cleanupCompanionTimer(true);
        return;
      }
      syncCompanionTimerFromClock();
    }, 500);
  };

  if (focusState.running) {
    startTicker();
  }

  container
    .querySelector<HTMLButtonElement>('[data-action="toggle-focus"]')
    ?.addEventListener('click', () => {
      if (focusState.running) {
        cleanupCompanionTimer(true);
        renderCompanionCard(container, appStore.getSnapshot());
      } else {
        focusState.completedPromptMinutes = null;
        focusState.completedDate = null;
        focusState.endAt = Date.now() + Math.max(1, focusState.remainingSeconds) * 1000;
        focusState.startedDate = plan.date;
        startTicker();
        renderCompanionCard(container, appStore.getSnapshot());
      }
    });

  // Leaving TodayView clears DOM ticker ONLY — timer keeps running accurately via `endAt`
  return () => {
    cleanupCompanionTimer(false);
  };
}
