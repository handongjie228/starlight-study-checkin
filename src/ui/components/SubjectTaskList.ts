import type { SubjectDailyTask, SubjectId } from '../../types/plan';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

function buildExternalHref(
  task: SubjectDailyTask,
  planDate: string,
  speakingMicroActive: boolean
): string {
  const baseUrl = task.externalLink?.url ?? '';
  if (!baseUrl) return '';
  if (task.subjectId !== 'speaking') return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}from=checkin&date=${encodeURIComponent(planDate)}${
    speakingMicroActive ? '&micro=1' : ''
  }`;
}

function renderSingleTaskCard(
  task: SubjectDailyTask,
  planDate: string,
  isChecked: boolean,
  speakingMicroActive: boolean,
  spanFull: boolean
): string {
  const statusLabel =
    task.status === 'escort'
      ? '🛡️ 护航日'
      : task.status === 'holiday'
      ? '🏮 春节轻学'
      : task.status === 'completed'
      ? '🎓 已完考'
      : '';

  return `
    <article
      class="task-card ${isChecked ? 'checked' : ''} ${task.isCompletedExam ? 'finished-exam' : ''} ${spanFull ? 'span-full' : ''}"
      data-testid="task-card-${task.subjectId}"
    >
      <div class="task-card-top">
        <div class="task-subject-meta">
          <div class="subject-pill-row">
            <span class="subject-tag" style="background: ${escapeHtml(task.accentColor)}33;">
              <span>${escapeHtml(task.subjectName)}</span>
            </span>
            <span class="duration-badge">⏱️ ${escapeHtml(task.recommendedDuration)}</span>
            ${
              task.subBadge
                ? `<span class="duration-badge">${escapeHtml(task.subBadge)}</span>`
                : ''
            }
            ${statusLabel ? `<span class="duration-badge">${statusLabel}</span>` : ''}
          </div>
          <h3 class="task-headline">${escapeHtml(task.headline)}</h3>
        </div>

        ${
          task.isCompletedExam
            ? `
            <span class="task-check-btn checked" data-testid="task-check-${task.subjectId}" aria-label="${escapeHtml(task.shortName)} 已完考">
              🎓 已收官
            </span>
          `
            : `
            <button
              type="button"
              class="task-check-btn ${isChecked ? 'checked' : ''}"
              data-testid="task-check-${task.subjectId}"
              data-check-subject="${task.subjectId}"
              aria-pressed="${isChecked ? 'true' : 'false'}"
            >
              ${isChecked ? '✓ 已打卡' : '○ 完成打卡'}
            </button>
          `
        }
      </div>

      ${
        task.specialTags.length > 0
          ? `
          <div class="special-tags-row">
            ${task.specialTags
              .map(
                (tag) => `
                <span class="special-tag-badge" data-special-tag="${escapeHtml(tag.type)}">
                  ${escapeHtml(tag.label)}${tag.detail ? ` · ${escapeHtml(tag.detail)}` : ''}
                </span>
              `
              )
              .join('')}
          </div>
        `
          : ''
      }

      ${
        task.isCompletedExam && task.completedMessage
          ? `
          <div class="task-field-row" style="background: var(--bg-tint-mint); font-weight: 700;">
            🎉 ${escapeHtml(task.completedMessage)}
          </div>
        `
          : ''
      }

      <div class="task-fields">
        ${task.fields
          .map(
            (f) => `
            <div class="task-field-row">
              <span class="task-field-label">${escapeHtml(f.label)}：</span>
              <span>${escapeHtml(f.value)}</span>
            </div>
          `
          )
          .join('')}
      </div>

      ${
        task.subjectId === 'speaking' || task.externalLink
          ? `
          <div class="speaking-controls-row">
            ${
              task.subjectId === 'speaking'
                ? `
                <button
                  type="button"
                  class="pill-btn ${speakingMicroActive ? 'active-chip' : 'blush'}"
                  data-testid="speaking-micro-toggle"
                  aria-pressed="${speakingMicroActive ? 'true' : 'false'}"
                >
                  ${speakingMicroActive ? '✨ 已开启 5 分钟微习惯版（点击收起）' : '⚡ 切换 5 分钟微习惯版（四选一）'}
                </button>
              `
                : ''
            }

            ${
              task.externalLink
                ? `
                <a
                  href="${escapeHtml(buildExternalHref(task, planDate, speakingMicroActive))}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="pill-btn mint"
                  data-testid="${task.subjectId === 'speaking' ? 'speaking-island-link' : `external-link-${task.subjectId}`}"
                >
                  🏝️ ${escapeHtml(task.externalLink.label)}
                </a>
              `
                : ''
            }
          </div>
          ${
            task.subjectId === 'speaking'
              ? `<div style="font-size:0.78rem;color:var(--ink-secondary);margin-top:4px;">💡 跳转「星光英语岛」练完口语后，别忘了切回本页点击右上角「完成打卡」点亮今日星光～</div>`
              : ''
          }

          ${
            task.subjectId === 'speaking' && speakingMicroActive && task.microOptions
              ? `
              <div class="micro-options-box" aria-label="5分钟微习惯四选一方案">
                ${task.microOptions
                  .map(
                    (opt) => `
                    <div class="micro-option-item">
                      <strong>${escapeHtml(opt.title)}</strong>
                      <span>${escapeHtml(opt.detail)}</span>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            `
              : ''
          }
        `
          : ''
      }
    </article>
  `;
}

export function renderSubjectTaskList(container: HTMLElement, snap: AppSnapshot): void {
  const { plan, state, streak } = snap;
  const dayRecord = state.checkIns[plan.date];
  const completedList = dayRecord?.completedSubjects ?? [];
  const flexProtected = Boolean(dayRecord?.flexProtected);
  const speakingMicroActive = Boolean(dayRecord?.speakingMicro);

  const activeTotal = plan.activeSubjectIds.length;
  const activeDoneCount = plan.activeSubjectIds.filter((id) => completedList.includes(id)).length;

  container.innerHTML = `
    ${
      plan.isHolidayFlexDay
        ? `
        <section class="flex-protect-banner" aria-label="春节弹性轻学与连胜保护">
          <div class="flex-protect-copy">
            <h3 class="flex-protect-title">
              🏮 ${escapeHtml(plan.holidayName ?? '春节')}双档弹性机制 · 连胜不断线守护
            </h3>
            <p class="flex-protect-desc">
              ${
                flexProtected
                  ? `已开启安心过年连胜保护！当前连胜 ${streak.currentStreak} 天稳稳保持不断线；如果突然想轻学，也可以照常勾选任意 1 科直接 +1 天！`
                  : '今天支持「轻学打卡」（任选 1 科完成即连胜 +1）或「一键连胜保护」（安心休息全休，保持原有连胜不断线）。'
              }
            </p>
          </div>
          <button
            type="button"
            class="flex-protect-btn ${flexProtected ? 'active' : ''}"
            data-testid="flex-protect-btn"
            aria-pressed="${flexProtected ? 'true' : 'false'}"
          >
            ${flexProtected ? '🛡️ 已开启连胜保护（点击可取消）' : '🛡️ 开启春节连胜保护（安心全休）'}
          </button>
        </section>
      `
        : ''
    }

    <div class="tasks-header-row">
      <h2 style="margin:0;font-size:1.12rem;font-weight:900;">
        📚 ${escapeHtml(plan.date)} 五线学习任务（已完成 ${activeDoneCount}/${activeTotal} 活跃科）
      </h2>
      <span style="font-size:0.84rem;color:var(--ink-secondary);font-weight:700;">
        ✨ 任意完成 ≥ 1 科即记入连胜 · 全科完成获满星 +20 XP
      </span>
    </div>

    <div class="tasks-grid">
      ${plan.tasks
        .map((task) =>
          renderSingleTaskCard(
            task,
            plan.date,
            completedList.includes(task.subjectId),
            speakingMicroActive,
            task.subjectId === 'speaking'
          )
        )
        .join('')}
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-check-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subjectId = btn.dataset.checkSubject as SubjectId | undefined;
      if (subjectId) {
        appStore.toggleSubject(subjectId);
      }
    });
  });

  container
    .querySelector<HTMLButtonElement>('[data-testid="flex-protect-btn"]')
    ?.addEventListener('click', () => {
      appStore.toggleFlexProtection();
    });

  container
    .querySelector<HTMLButtonElement>('[data-testid="speaking-micro-toggle"]')
    ?.addEventListener('click', () => {
      appStore.toggleSpeakingMicro();
    });
}
