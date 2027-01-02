import {
  addDays,
  clampPlanDate,
  getDefaultAppDate,
} from '../../core/calendar';
import { resolveDayPlan } from '../../core/planResolver';
import {
  addFocusMinutes,
  createDefaultState,
  exportBackupJson,
  loadAppState,
  parseAndMergeBackup,
  saveAppState,
  toggleFlexProtection as toggleFlexProtectionAction,
  toggleSpeakingMicro as toggleSpeakingMicroAction,
  toggleSubjectCheckIn,
  updateDayNote,
  upsertMockScore,
  upsertRecordingLog,
} from '../../core/storage';
import { computeStreak } from '../../core/streak';
import { CHUXI_DATE, CHUNJIE_DATE, PLAN_MAX_DATE, PLAN_MIN_DATE } from '../../data';
import type { DailyPlanBundle, ModePreference, SubjectId } from '../../types/plan';
import type {
  DayCheckIn,
  MockScoreRecord,
  NavTab,
  RecordingLogEntry,
  StarlightAppState,
  StreakSummary,
} from '../../types/state';

export interface AppSnapshot {
  state: StarlightAppState;
  plan: DailyPlanBundle;
  streak: StreakSummary;
  toastMessage: string | null;
  sparkleNonce: number;
  companionTapIndex: number;
  companionBounceNonce: number;
}

type Listener = (snapshot: AppSnapshot) => void;

const COMPANION_TAP_LINES = [
  '喵呜～摸摸头！今天哪怕只推进 1 个小任务，星光也在悄悄积攒哦 ✨',
  '小星随时都在！启动最难的那 5 分钟，剩下的交给我们一起搞定 (๑•̀ㅂ•́)و✧',
  '记得喝口水、伸个懒腰～高数/线代/六级/WPS/口语，我们在 2030 年的星海顶峰相见！',
  '听说去「星光英语岛」聊两句，今天口语的启动摩擦力就会变成零呢 🏝️',
  '就算遇到选修课高峰或春节团圆，我们也有护航和连胜保护，永远不用害怕断线 🌟',
];

/**
 * Resolve the stable global streak anchor so browsing historical or future dates
 * never causes the top streak counter to unexpectedly drop to 0:
 * - Normally anchors at real today (`getDefaultAppDate()`).
 * - If the user has recorded future-dated check-ins / holiday protections (e.g., before 2027-01-19 previewing
 *   2027-02-04..06), anchors at the latest active check-in/protection date so their live progress is accurately shown.
 */
function resolveGlobalStreakAnchor(checkIns: Record<string, DayCheckIn>): string {
  const defaultToday = getDefaultAppDate();
  let latestActive = defaultToday;
  for (const [dateStr, rec] of Object.entries(checkIns)) {
    if (!rec || dateStr < PLAN_MIN_DATE || dateStr > PLAN_MAX_DATE) continue;
    const isActive =
      rec.completedSubjects.length >= 1 ||
      ((dateStr === CHUXI_DATE || dateStr === CHUNJIE_DATE) && Boolean(rec.flexProtected));
    if (isActive && dateStr > latestActive) {
      latestActive = dateStr;
    }
  }
  return latestActive;
}

class StarlightAppStore {
  private state: StarlightAppState;
  private listeners = new Set<Listener>();
  private toastMessage: string | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private sparkleNonce = 0;
  private companionTapIndex = -1;
  private companionBounceNonce = 0;

  // Cached streak to avoid recomputing 3x per commit
  private cachedCheckInsRef: Record<string, DayCheckIn> | null = null;
  private cachedAnchorDate = '';
  private cachedStreak: StreakSummary | null = null;

  constructor() {
    this.state = loadAppState();
  }

  private getStreakFor(checkIns: Record<string, DayCheckIn>): StreakSummary {
    const anchor = resolveGlobalStreakAnchor(checkIns);
    if (
      this.cachedStreak &&
      this.cachedCheckInsRef === checkIns &&
      this.cachedAnchorDate === anchor
    ) {
      return this.cachedStreak;
    }
    const computed = computeStreak(checkIns, anchor);
    this.cachedCheckInsRef = checkIns;
    this.cachedAnchorDate = anchor;
    this.cachedStreak = computed;
    return computed;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AppSnapshot {
    const plan = resolveDayPlan(this.state.selectedDate, this.state.modePreference);
    const streak = this.getStreakFor(this.state.checkIns);
    return {
      state: this.state,
      plan,
      streak,
      toastMessage: this.toastMessage,
      sparkleNonce: this.sparkleNonce,
      companionTapIndex: this.companionTapIndex,
      companionBounceNonce: this.companionBounceNonce,
    };
  }

  private commit(nextState: StarlightAppState, options?: { sparkle?: boolean; toast?: string }): void {
    const prevStreak = this.getStreakFor(this.state.checkIns);
    this.state = nextState;
    const saved = saveAppState(this.state);

    if (options?.sparkle) {
      this.sparkleNonce += 1;
    }

    const nextStreak = this.getStreakFor(this.state.checkIns);
    const newlyUnlocked = nextStreak.badges.filter(
      (b) => b.unlocked && !prevStreak.badges.find((pb) => pb.id === b.id && pb.unlocked)
    );

    const toastParts: string[] = [];
    if (!saved) {
      toastParts.push('⚠️ 本地存储写入失败（空间已满或无痕模式受限），请尽快导出 JSON 备份！');
    } else if (options?.toast) {
      toastParts.push(options.toast);
    }

    if (newlyUnlocked.length > 0) {
      this.sparkleNonce += 1;
      toastParts.push(
        `🎉 解锁新勋章：${newlyUnlocked.map((b) => `${b.icon} ${b.title}`).join('、')}！`
      );
    }

    if (toastParts.length > 0) {
      this.setToast(toastParts.join(' ｜ '));
    }

    this.emit(nextStreak);
  }

  private setToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = setTimeout(() => {
      this.toastMessage = null;
      this.emit();
    }, 3600);
  }

  private emit(precomputedStreak?: StreakSummary): void {
    const plan = resolveDayPlan(this.state.selectedDate, this.state.modePreference);
    const streak = precomputedStreak ?? this.getStreakFor(this.state.checkIns);
    const snap: AppSnapshot = {
      state: this.state,
      plan,
      streak,
      toastMessage: this.toastMessage,
      sparkleNonce: this.sparkleNonce,
      companionTapIndex: this.companionTapIndex,
      companionBounceNonce: this.companionBounceNonce,
    };
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  showNotice(msg: string): void {
    this.setToast(msg);
    this.emit();
  }

  setSelectedDate(dateStr: string): void {
    const safe = clampPlanDate(dateStr);
    if (safe === this.state.selectedDate) return;
    this.companionTapIndex = -1;
    this.commit({
      ...this.state,
      selectedDate: safe,
    });
  }

  shiftSelectedDate(deltaDays: number): void {
    const shifted = addDays(this.state.selectedDate, deltaDays);
    this.setSelectedDate(clampPlanDate(shifted));
  }

  jumpToDefaultDate(): void {
    this.setSelectedDate(getDefaultAppDate());
  }

  setModePreference(modePreference: ModePreference): void {
    if (modePreference === this.state.modePreference) return;
    this.commit({
      ...this.state,
      modePreference,
    });
  }

  setActiveNav(activeNav: NavTab): void {
    if (activeNav === this.state.activeNav) return;
    this.commit({
      ...this.state,
      activeNav,
    });
  }

  toggleSubject(subjectId: SubjectId, targetDate: string = this.state.selectedDate): void {
    const date = clampPlanDate(targetDate);
    const prevDone = this.state.checkIns[date]?.completedSubjects.includes(subjectId) ?? false;
    const nextState = toggleSubjectCheckIn(this.state, date, subjectId);
    const plan = resolveDayPlan(date, nextState.modePreference);
    const completed = nextState.checkIns[date]?.completedSubjects ?? [];
    const isFullDay =
      plan.activeSubjectIds.length > 0 &&
      plan.activeSubjectIds.every((id) => completed.includes(id));

    if (!prevDone) {
      const toast = isFullDay
        ? '✨ 今日全科满星通关！小星为你撒下星光礼花 (+20 满星加成)！'
        : '🌟 打卡成功！星光能量 +10，连胜稳稳向前！';
      this.commit(nextState, { sparkle: true, toast });
    } else {
      this.commit(nextState, { toast: '已取消该科目今日打卡状态。' });
    }
  }

  toggleFlexProtection(): void {
    const date = this.state.selectedDate;
    if (date !== CHUXI_DATE && date !== CHUNJIE_DATE) return;
    const prevProtected = Boolean(this.state.checkIns[date]?.flexProtected);
    const nextState = toggleFlexProtectionAction(this.state, date);
    this.commit(nextState, {
      sparkle: !prevProtected,
      toast: !prevProtected
        ? '🏮 已开启春节连胜保护！安心团圆休息，原有连胜绝不断线～'
        : '已关闭春节全休保护开关。',
    });
  }

  toggleSpeakingMicro(): void {
    const nextState = toggleSpeakingMicroAction(this.state, this.state.selectedDate);
    const enabled = Boolean(nextState.checkIns[this.state.selectedDate]?.speakingMicro);
    this.commit(nextState, {
      toast: enabled ? '已切换今日口语为「5 分钟微习惯版（四选一）」' : '已恢复常规口语方案',
    });
  }

  recordFocusSession(
    minutes: number,
    quickSubjectId?: SubjectId,
    targetDate: string = this.state.selectedDate
  ): void {
    const safeDate = clampPlanDate(targetDate);
    let nextState = addFocusMinutes(this.state, safeDate, minutes);
    if (quickSubjectId) {
      const alreadyDone =
        nextState.checkIns[safeDate]?.completedSubjects.includes(quickSubjectId) ?? false;
      if (!alreadyDone) {
        nextState = toggleSubjectCheckIn(nextState, safeDate, quickSubjectId);
      }
    }
    this.commit(nextState, {
      sparkle: true,
      toast: `⏱️ 专注 ${minutes} 分钟达成（记入 ${safeDate}）！已转化为星光能量～`,
    });
  }

  saveDayNote(note: string, targetDate: string = this.state.selectedDate): void {
    const nextState = updateDayNote(this.state, targetDate, note.trim());
    this.commit(nextState, {
      sparkle: note.trim().length > 0,
      toast: note.trim().length > 0 ? '💌 已存入时间胶囊与今日复盘！' : '已清空当日寄语。',
    });
  }

  saveMockScore(record: MockScoreRecord): boolean {
    const nextState = upsertMockScore(this.state, record);
    if (nextState === this.state) {
      this.showNotice('⚠️ 模考日期需在计划范围（2027-01-19 至 2030-06-30）内，且分数不能为空。');
      return false;
    }
    this.commit(nextState, {
      sparkle: true,
      toast: `📝 已保存 ${record.label} 模考成绩记录！`,
    });
    return true;
  }

  saveRecordingLog(entry: RecordingLogEntry): void {
    const nextState = upsertRecordingLog(this.state, entry);
    this.commit(nextState, {
      sparkle: entry.done,
      toast: `🎙️ 已更新第 #${entry.milestoneId} 次口语录音里程碑！`,
    });
  }

  tapCompanion(): string {
    this.companionTapIndex = (this.companionTapIndex + 1) % COMPANION_TAP_LINES.length;
    this.companionBounceNonce += 1;
    const line = COMPANION_TAP_LINES[this.companionTapIndex];
    this.commit({
      ...this.state,
      lastCompanionTapAt: new Date().toISOString(),
    });
    return line;
  }

  exportBackup(): string {
    return exportBackupJson(this.state);
  }

  importBackup(rawJson: string): { ok: true; importedDays: number } | { ok: false; error: string } {
    const result = parseAndMergeBackup(rawJson, this.state);
    if (!result.ok) {
      this.setToast(`导入失败：${result.error}`);
      this.emit();
      return result;
    }
    this.commit(result.state, {
      sparkle: true,
      toast: `📦 成功合并导入 ${result.importedDays} 天打卡记录！`,
    });
    return { ok: true, importedDays: result.importedDays };
  }

  resetAllData(): void {
    const fresh = createDefaultState();
    fresh.selectedDate = this.state.selectedDate || PLAN_MIN_DATE;
    fresh.activeNav = this.state.activeNav;
    this.companionTapIndex = -1;
    this.commit(fresh, { toast: '已重置全部本地打卡记录。' });
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const appStore = new StarlightAppStore();
