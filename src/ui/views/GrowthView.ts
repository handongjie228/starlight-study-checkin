import {
  PLAN_MAX_DATE,
  PLAN_MIN_DATE,
  SPEAKING_RECORDING_MILESTONES,
  SUBJECT_METAS,
} from '../../data';
import type { SubjectId } from '../../types/plan';
import { appStore, escapeHtml, type AppSnapshot } from '../state/appStore';

// Preserve unsaved drafts across re-renders so clicking one item never wipes another form's input
const growthNoteDrafts = new Map<string, string>();
const recordingNoteDrafts = new Map<number, string>();
interface MockFormDraft {
  subjectId: SubjectId;
  date: string;
  label: string;
  score: string;
  errorCodes: string;
}
let mockFormDraft: MockFormDraft | null = null;

export function renderGrowthView(container: HTMLElement, snap: AppSnapshot): void {
  const { state, streak } = snap;

  const savedNotes = Object.values(state.checkIns)
    .filter((rec) => rec.note && rec.note.trim().length > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const mockEntries = Object.values(state.mockScores).sort((a, b) => (a.date < b.date ? 1 : -1));

  const displayGrowthNote = growthNoteDrafts.has(state.selectedDate)
    ? (growthNoteDrafts.get(state.selectedDate) ?? '')
    : (state.checkIns[state.selectedDate]?.note ?? '');

  const draftMock: MockFormDraft = mockFormDraft ?? {
    subjectId: 'cet6',
    date: state.selectedDate,
    label: '',
    score: '',
    errorCodes: '',
  };

  container.innerHTML = `
    <div class="view-container">
      <section class="sketch-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <h2 style="margin:0;font-size:1.22rem;font-weight:900;">🌱 3.5 年成长胶囊 & 勋章星海</h2>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--ink-secondary);">
              Lv.${streak.levelInfo.level} ${escapeHtml(streak.levelInfo.title)} · 累计 ${streak.totalXp} XP · 小星陪你从 2027.01.19 走向 2030.06 毕业！
            </p>
          </div>
          <div class="companion-stats">
            <span class="stat-chip streak">🔥 当前 ${streak.currentStreak} 天 / 最长 ${streak.longestStreak} 天</span>
            <span class="stat-chip xp">📚 累计打卡 ${streak.totalCheckInDays} 天 · ${streak.totalSubjectCompletions} 科次</span>
            <span class="stat-chip level">⏱️ 专注 ${streak.totalFocusMinutes} 分钟</span>
          </div>
        </div>
      </section>

      <section class="sketch-card">
        <h3 style="margin:0 0 12px;font-size:1.05rem;font-weight:900;">🏅 星光勋章墙（已解锁 ${streak.badges.filter((b) => b.unlocked).length}/${streak.badges.length}）</h3>
        <div class="badges-grid" data-testid="badges-grid">
          ${streak.badges
            .map(
              (badge) => `
              <div class="badge-card ${badge.unlocked ? 'unlocked' : 'locked'}" data-badge-id="${badge.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-size:1.5rem;">${badge.icon}</span>
                  <span class="duration-badge">${badge.unlocked ? '✅ 已解锁' : escapeHtml(badge.progressLabel ?? '未解锁')}</span>
                </div>
                <strong style="font-size:0.96rem;">${escapeHtml(badge.title)}</strong>
                <span style="font-size:0.8rem;color:var(--ink-secondary);">${escapeHtml(badge.description)}</span>
                <span style="font-size:0.76rem;color:var(--brand-indigo);font-weight:700;">条件：${escapeHtml(badge.requirementText)}</span>
              </div>
            `
            )
            .join('')}
        </div>
      </section>

      <div class="growth-two-col">
        <section class="sketch-card">
          <h3 style="margin:0 0 10px;font-size:1.05rem;font-weight:900;">💌 时间胶囊 & 复盘日志（${savedNotes.length} 条）</h3>
          <p style="margin:0 0 10px;font-size:0.82rem;color:var(--ink-secondary);">
            在「今日打卡」底部或这里记录每日复盘、错因编码与给 2030 年的自己的一句话：
          </p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
            <input
              type="text"
              class="text-input"
              data-growth-note-input
              placeholder="给 ${state.selectedDate} 补记一条时间胶囊寄语…"
              value="${escapeHtml(displayGrowthNote)}"
            />
            <button type="button" class="pill-btn primary" data-action="save-growth-note">
              💾 保存到 ${state.selectedDate}
            </button>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto;">
            ${
              savedNotes.length === 0
                ? `<div class="task-field-row">还没有时间胶囊记录～去写下你的第一条学习留痕吧 ✨</div>`
                : savedNotes
                    .map(
                      (rec) => `
                      <div class="task-field-row" style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                          <span class="task-field-label">${rec.date}</span>
                          <span>${escapeHtml(rec.note ?? '')}</span>
                        </div>
                        <button type="button" class="quick-date-btn" data-jump-note-date="${rec.date}">定位</button>
                      </div>
                    `
                    )
                    .join('')
            }
          </div>
        </section>

        <section class="sketch-card">
          <h3 style="margin:0 0 10px;font-size:1.05rem;font-weight:900;">📝 模考成绩 & 错因档案</h3>
          <form data-form="mock-score" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select name="subjectId" class="text-input" aria-label="模考科目">
                <option value="gaoshu" ${draftMock.subjectId === 'gaoshu' ? 'selected' : ''}>${SUBJECT_METAS.gaoshu.shortName}</option>
                <option value="linalg" ${draftMock.subjectId === 'linalg' ? 'selected' : ''}>${SUBJECT_METAS.linalg.shortName}</option>
                <option value="cet6" ${draftMock.subjectId === 'cet6' ? 'selected' : ''}>${SUBJECT_METAS.cet6.shortName}</option>
                <option value="wps" ${draftMock.subjectId === 'wps' ? 'selected' : ''}>${SUBJECT_METAS.wps.shortName}</option>
              </select>
              <input type="date" name="date" class="text-input" min="${PLAN_MIN_DATE}" max="${PLAN_MAX_DATE}" value="${escapeHtml(draftMock.date)}" aria-label="模考日期" />
            </div>
            <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:8px;">
              <input type="text" name="label" class="text-input" value="${escapeHtml(draftMock.label)}" placeholder="如：CET-6 模考 1 / 高数模拟 2" required />
              <input type="text" name="score" class="text-input" value="${escapeHtml(draftMock.score)}" placeholder="分数 如 565 / 92" required />
            </div>
            <input type="text" name="errorCodes" class="text-input" value="${escapeHtml(draftMock.errorCodes)}" placeholder="错因编码（如：V词汇 / L听力 / C计算失误）" />
            <button type="submit" class="pill-btn mint" data-testid="mock-score-submit-btn">➕ 记录这次模考成绩</button>
          </form>

          <div style="display:flex;flex-direction:column;gap:8px;max-height:260px;overflow-y:auto;" data-testid="mock-scores-list">
            ${
              mockEntries.length === 0
                ? `<div class="task-field-row">暂无模考记录。在模考日完成后把成绩记下来，小星帮你见证曲线攀升！</div>`
                : mockEntries
                    .map(
                      (m) => `
                      <div class="task-field-row">
                        <span class="task-field-label">${escapeHtml(SUBJECT_METAS[m.subjectId]?.shortName ?? m.subjectId)} · ${escapeHtml(m.date)}</span>
                        <strong>${escapeHtml(m.label)}：${escapeHtml(m.score)}</strong>
                        ${m.errorCodes ? `<div style="font-size:0.8rem;color:var(--ink-secondary);">错因：${escapeHtml(m.errorCodes)}</div>` : ''}
                      </div>
                    `
                    )
                    .join('')
            }
          </div>
        </section>
      </div>

      <section class="sketch-card">
        <h3 style="margin:0 0 8px;font-size:1.05rem;font-weight:900;">🎙️ 3.5 年口语 8 次同题 2 分钟录音里程碑档案</h3>
        <p style="margin:0 0 12px;font-size:0.84rem;color:var(--ink-secondary);">
          每半年用同一主题录制 2 分钟不写草稿的英文自述，横跨大一寒假到 2030 毕业！
        </p>
        <div class="tasks-grid">
          ${SPEAKING_RECORDING_MILESTONES.map((ms) => {
            const log = state.recordingLogs[ms.id];
            const isDone = Boolean(log?.done);
            const noteVal = recordingNoteDrafts.has(ms.id)
              ? (recordingNoteDrafts.get(ms.id) ?? '')
              : (log?.improvement ?? '');
            return `
              <div class="milestone-item ${isDone ? 'done' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong>${escapeHtml(ms.label)} · ${ms.date}（${escapeHtml(ms.targetLevel)}）</strong>
                  <button
                    type="button"
                    class="quick-date-btn"
                    data-toggle-recording="${ms.id}"
                  >${isDone ? '✅ 已存档' : '○ 标记完成'}</button>
                </div>
                <div class="en-text" style="font-size:0.82rem;font-weight:700;color:var(--brand-indigo);">${escapeHtml(ms.prompt)}</div>
                ${
                  ms.milestoneNote
                    ? `<div style="font-size:0.8rem;color:var(--ink-secondary);">${escapeHtml(ms.milestoneNote)}</div>`
                    : ''
                }
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <input
                    type="text"
                    class="text-input"
                    style="flex:1;min-width:160px;"
                    data-rec-note="${ms.id}"
                    placeholder="记录卡顿次数/流畅度/进步点…"
                    value="${escapeHtml(noteVal)}"
                  />
                  <button type="button" class="pill-btn" data-save-rec-note="${ms.id}">保存感悟</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;

  const growthInput = container.querySelector<HTMLInputElement>('[data-growth-note-input]');
  growthInput?.addEventListener('input', () => {
    growthNoteDrafts.set(state.selectedDate, growthInput.value);
  });

  container
    .querySelector<HTMLButtonElement>('[data-action="save-growth-note"]')
    ?.addEventListener('click', () => {
      if (growthInput) {
        growthNoteDrafts.delete(state.selectedDate);
        appStore.saveDayNote(growthInput.value, state.selectedDate);
      }
    });

  container.querySelectorAll<HTMLButtonElement>('[data-jump-note-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.dataset.jumpNoteDate;
      if (d) {
        appStore.setSelectedDate(d);
        appStore.setActiveNav('today');
      }
    });
  });

  const mockForm = container.querySelector<HTMLFormElement>('[data-form="mock-score"]');
  const captureMockDraft = () => {
    if (!mockForm) return;
    const fd = new FormData(mockForm);
    mockFormDraft = {
      subjectId: String(fd.get('subjectId') ?? 'cet6') as SubjectId,
      date: String(fd.get('date') ?? state.selectedDate),
      label: String(fd.get('label') ?? ''),
      score: String(fd.get('score') ?? ''),
      errorCodes: String(fd.get('errorCodes') ?? ''),
    };
  };
  mockForm?.addEventListener('input', captureMockDraft);
  mockForm?.addEventListener('change', captureMockDraft);

  mockForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const subjectId = String(fd.get('subjectId') ?? 'cet6') as SubjectId;
    const date = String(fd.get('date') ?? state.selectedDate);
    const label = String(fd.get('label') ?? '').trim();
    const score = String(fd.get('score') ?? '').trim();
    const errorCodes = String(fd.get('errorCodes') ?? '').trim();
    if (!label || !score) return;
    const ok = appStore.saveMockScore({
      id: `${subjectId}_${date}_${Date.now()}`,
      subjectId,
      date,
      label,
      score,
      ...(errorCodes ? { errorCodes } : {}),
      updatedAt: new Date().toISOString(),
    });
    if (ok) {
      mockFormDraft = null;
    }
  });

  container.querySelectorAll<HTMLInputElement>('[data-rec-note]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const id = Number(inp.dataset.recNote);
      if (Number.isInteger(id)) {
        recordingNoteDrafts.set(id, inp.value);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-toggle-recording]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.toggleRecording);
      const prev = state.recordingLogs[id];
      const inp = container.querySelector<HTMLInputElement>(`[data-rec-note="${id}"]`);
      recordingNoteDrafts.delete(id);
      appStore.saveRecordingLog({
        milestoneId: id,
        done: !prev?.done,
        improvement: inp?.value ?? prev?.improvement,
        updatedAt: new Date().toISOString(),
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-save-rec-note]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.saveRecNote);
      const prev = state.recordingLogs[id];
      const inp = container.querySelector<HTMLInputElement>(`[data-rec-note="${id}"]`);
      recordingNoteDrafts.delete(id);
      appStore.saveRecordingLog({
        milestoneId: id,
        done: prev?.done ?? true,
        improvement: inp?.value ?? '',
        updatedAt: new Date().toISOString(),
      });
    });
  });
}
