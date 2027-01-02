import type { ModePreference, SubjectId } from './plan';

export interface DayCheckIn {
  date: string;                 // 'YYYY-MM-DD'
  completedSubjects: SubjectId[]; // 当日已完成打卡的活跃科目 ID 列表
  flexProtected?: boolean;      // 除夕(2027-02-05)/春节(2027-02-06)一键全休连胜保护开关
  speakingMicro?: boolean;      // 当日是否启用了口语 5 分钟微习惯版
  focusMinutes?: number;        // 专注计时器累计分钟数
  note?: string;                // 今日复盘/错因编码/时间胶囊寄语
  updatedAt?: string;           // ISO 时间戳
}

export interface MockScoreRecord {
  id: string;
  subjectId: SubjectId;
  date: string;
  label: string;
  score: string;
  errorCodes?: string;
  note?: string;
  updatedAt: string;
}

export interface RecordingLogEntry {
  milestoneId: number;
  done: boolean;
  pauseCount?: string;
  fluencyRating?: string;
  flaw?: string;
  improvement?: string;
  updatedAt: string;
}

export type NavTab = 'today' | 'calendar' | 'growth' | 'settings';

export interface StarlightAppState {
  version: 1;
  selectedDate: string;
  lastOpenedDay?: string;       // 本地自然日 'YYYY-MM-DD'，跨天打开时自动归位到真实今日
  modePreference: ModePreference;
  checkIns: Record<string, DayCheckIn>;
  mockScores: Record<string, MockScoreRecord>;
  recordingLogs: Record<number, RecordingLogEntry>;
  activeNav: NavTab;
  lastCompanionTapAt?: string;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  icon: string;
  description: string;
  requirementText: string;
}

export interface UnlockedBadge extends BadgeDefinition {
  unlocked: boolean;
  progressLabel?: string;
}

export interface CompanionLevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
}

export interface StreakSummary {
  anchorDate: string;
  currentStreak: number;
  longestStreak: number;
  totalCheckInDays: number;
  totalSubjectCompletions: number;
  totalFocusMinutes: number;
  pendingToday: boolean;
  isAnchorProtected: boolean;
  holidayBridgeActive: boolean;
  totalXp: number;
  levelInfo: CompanionLevelInfo;
  badges: UnlockedBadge[];
}
