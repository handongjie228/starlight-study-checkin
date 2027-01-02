import { STARLIGHT_ISLAND_URL, SUBJECT_METAS, SUBJECT_ORDER } from '../../data';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

let confirmResetPending = false;
let iosGuideExpanded = true;

export function resetSettingsConfirmState(): void {
  confirmResetPending = false;
}

export function renderSettingsView(container: HTMLElement, snap: AppSnapshot): void {
  const { state, streak } = snap;
  const checkInCount = Object.keys(state.checkIns).length;

  container.innerHTML = `
    <div class="view-container">
      <section class="sketch-card">
        <h2 style="margin:0 0 6px;font-size:1.2rem;font-weight:900;">⚙️ 跨设备 JSON 备份 & PWA 设置</h2>
        <p style="margin:0;font-size:0.86rem;color:var(--ink-secondary);">
          本应用为零后端、零反代的纯静态 PWA，所有打卡与成长记录安全保存在浏览器本地（已记录 ${checkInCount} 个日期 · ${streak.totalXp} XP）。建议每月或换手机前导出一次 JSON 备份！
        </p>

        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px;align-items:center;">
          <button
            type="button"
            class="pill-btn primary"
            data-testid="export-backup-btn"
          >
            📤 导出完整 JSON 备份
          </button>

          <label class="pill-btn mint" style="cursor:pointer;">
            📥 导入并合并 JSON 备份
            <input
              type="file"
              accept=".json,application/json"
              data-testid="import-backup-input"
              style="position:absolute;opacity:0;width:1px;height:1px;overflow:hidden;"
            />
          </label>
        </div>
      </section>

      <section class="sketch-card">
        <details data-ios-guide-details ${iosGuideExpanded ? 'open' : ''}>
          <summary style="cursor:pointer;font-weight:900;font-size:1.05rem;min-height:44px;display:flex;align-items:center;">
            📱 iPhone Safari「添加到主屏幕」3 步指引（变身独立全屏 App）
          </summary>
          <div class="ios-guide-steps">
            <div class="ios-step-card">
              <strong>第 1 步 · 用 Safari 打开</strong>
              <p style="margin:6px 0 0;color:var(--ink-secondary);">
                在 iPhone 上用自带 <strong>Safari 浏览器</strong>打开本页面，点击底部工具栏中间的「分享」图标（方框带向上箭头）。
              </p>
            </div>
            <div class="ios-step-card">
              <strong>第 2 步 · 添加到主屏幕</strong>
              <p style="margin:6px 0 0;color:var(--ink-secondary);">
                向上滑动分享菜单，找到并点击 <strong>「添加到主屏幕」</strong>，名称可保留「星光打卡」。
              </p>
            </div>
            <div class="ios-step-card">
              <strong>第 3 步 · 离线可用</strong>
              <p style="margin:6px 0 0;color:var(--ink-secondary);">
                从桌面图标启动即可享受无浏览器地址栏的独立沉浸体验，Service Worker 也会在断网时离线缓存今日计划！
              </p>
            </div>
          </div>
        </details>
      </section>

      <section class="sketch-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;font-size:1.05rem;font-weight:900;">📚 五线并行学习计划总览（2027.01.19 统一启动）</h3>
          <a
            href="${STARLIGHT_ISLAND_URL}"
            target="_blank"
            rel="noopener noreferrer"
            class="pill-btn blush"
          >🏝️ 访问配套「星光英语岛」↗</a>
        </div>

        <div class="task-fields">
          ${SUBJECT_ORDER.map((id) => {
            const meta = SUBJECT_METAS[id];
            return `
              <div class="task-field-row">
                <span class="task-field-label">${escapeHtml(meta.name)}</span>
                <span>周期：${meta.startDate} – ${meta.endDate}（${escapeHtml(meta.totalLabel)}） ｜ 寒假：${escapeHtml(meta.winterBudget)} ｜ 开学：${escapeHtml(meta.semesterBudget)} ｜ 目标：${escapeHtml(meta.goalLabel)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="soft-card">
        <h3 style="margin:0 0 8px;font-size:1rem;font-weight:900;">🧹 本地数据管理</h3>
        <p style="margin:0 0 12px;font-size:0.84rem;color:var(--ink-secondary);">
          如需重新开始测试或清空当前浏览器数据，可先导出备份后再执行重置。
        </p>
        ${
          confirmResetPending
            ? `
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              <button type="button" class="pill-btn" style="background:#FFE4EC;" data-action="confirm-reset">
                ⚠️ 确认清空全部本地记录
              </button>
              <button type="button" class="pill-btn" data-action="cancel-reset">
                取消
              </button>
            </div>
          `
            : `
            <button type="button" class="pill-btn" data-action="request-reset">
              重置本地打卡数据
            </button>
          `
        }
      </section>
    </div>
  `;

  container
    .querySelector<HTMLButtonElement>('[data-testid="export-backup-btn"]')
    ?.addEventListener('click', () => {
      const jsonText = appStore.exportBackup();
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `starlight-checkin-backup-${state.selectedDate}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

  container
    .querySelector<HTMLInputElement>('[data-testid="import-backup-input"]')
    ?.addEventListener('change', (e) => {
      const input = e.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          appStore.importBackup(reader.result);
        }
        input.value = '';
      };
      reader.readAsText(file);
    });

  container
    .querySelector<HTMLButtonElement>('[data-action="request-reset"]')
    ?.addEventListener('click', () => {
      confirmResetPending = true;
      renderSettingsView(container, appStore.getSnapshot());
    });

  container
    .querySelector<HTMLButtonElement>('[data-action="cancel-reset"]')
    ?.addEventListener('click', () => {
      confirmResetPending = false;
      renderSettingsView(container, appStore.getSnapshot());
    });

  container
    .querySelector<HTMLButtonElement>('[data-action="confirm-reset"]')
    ?.addEventListener('click', () => {
      confirmResetPending = false;
      appStore.resetAllData();
    });

  container
    .querySelector<HTMLDetailsElement>('[data-ios-guide-details]')
    ?.addEventListener('toggle', (e) => {
      iosGuideExpanded = (e.currentTarget as HTMLDetailsElement).open;
    });
}
