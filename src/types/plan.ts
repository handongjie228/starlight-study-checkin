export type SubjectId = 'gaoshu' | 'linalg' | 'cet6' | 'wps' | 'speaking';

export type ModePreference = 'auto' | 'winter' | 'semester' | 'light_guard';

export type EffectivePhase = 'winter' | 'transition' | 'semester' | 'sprint' | 'longterm';

export type SpecialTagType =
  | 'start'
  | 'holiday'
  | 'mock'
  | 'escort'
  | 'exam'
  | 'chapter_test'
  | 'review'
  | 'transition'
  | 'recording_milestone';

export interface SpecialTag {
  type: SpecialTagType;
  subjectId?: SubjectId;
  label: string;
  detail?: string;
}

export interface MathDayDetail {
  dateStr: string;
  endDateStr?: string;
  dateLabel: string;
  weekday: string;
  weekCode: string;
  tag: string;
  title: string;
  course: string;
  practice: string;
  must: string;
  note: string;
  method: string;
  duration: string;
  badgeCls: string;
}

export interface MathWeekScheduleRow {
  dayPattern: string;
  weekdays: number[]; // 0 = Mon .. 6 = Sun
  task: string;
  duration: string;
}

export interface MathWeekDetail {
  weekCode: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  phaseTag: string;
  title: string;
  course: string;
  practice: string;
  scheduleRows: MathWeekScheduleRow[];
  checkpoint: string;
  parallelTip: string;
}

export interface MathRoadmapWeek {
  weekCode: string;
  dateRange: string;
  phase: string;
  content: string;
  checkpoint: string;
}

export interface Cet6DayRecord {
  idx: number;
  date: string;
  dateLabel: string;
  vid: string;
  vidDesc: string;
  task: string;
  vocab: string;
  out: string;
  type: string;
}

export interface WpsDayRecord {
  idx: number;
  date: string;
  dateLabel: string;
  tag: string;
  res: string;
  task: string;
  out: string;
  type: string;
}

export interface SpeakingDailyRecord {
  date: string;
  topic: string;
  task: string;
  resource: string;
  duration: string;
  isHoliday?: boolean;
}

export interface SpeakingWeeklyRecord {
  weekCode: string;
  startDate: string;
  endDate: string;
  rhythm: string;
  microTopic: string;
  resource: string;
  weekendCheck: string;
  isEscortWeek?: boolean;
}

export interface SpeakingMonthlyRecord {
  phaseCode: '2A' | '2B' | '3A' | '3B' | '4';
  phaseName: string;
  dailyMinutes: string;
  monthKeys: string[];
  monthLabel: string;
  theme: string;
  inputMaterial: string;
  outputTraining: string;
  milestone: string;
}

export interface SpeakingMicroOption {
  id: 'A' | 'B' | 'C' | 'D';
  title: string;
  detail: string;
}

export interface SpeakingRecordingMilestone {
  id: number;
  label: string;
  date: string;
  targetLevel: string;
  prompt: string;
  milestoneNote?: string;
}

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  shortName: string;
  startDate: string;
  endDate: string;
  totalLabel: string;
  winterBudget: string;
  semesterBudget: string;
  goalLabel: string;
  accentColor: string;
}

export interface TaskField {
  label: string;
  value: string;
}

export interface SubjectDailyTask {
  subjectId: SubjectId;
  subjectName: string;
  shortName: string;
  accentColor: string;
  status: 'active' | 'holiday' | 'escort' | 'completed';
  isCompletedExam: boolean;
  completedMessage?: string;
  dayIndex?: number;
  weekCode?: string;
  headline: string;
  subBadge?: string;
  recommendedDuration: string;
  fields: TaskField[];
  specialTags: SpecialTag[];
  microOptions?: SpeakingMicroOption[];
  externalLink?: {
    label: string;
    url: string;
  };
}

export interface DailyPlanBundle {
  date: string;
  weekdayIndex: number; // 0 = Mon .. 6 = Sun
  weekdayLabel: string;
  naturalPhase: EffectivePhase;
  effectiveMode: ModePreference;
  modeLabel: string;
  modeTip: string;
  isHolidayFlexDay: boolean;
  holidayName?: string;
  specialTags: SpecialTag[];
  tasks: SubjectDailyTask[];
  activeSubjectIds: SubjectId[];
  completedSubjectIds: SubjectId[];
}

export interface QuickKeyDate {
  date: string;
  label: string;
  category: 'milestone' | 'holiday' | 'mock' | 'escort' | 'exam';
  subjectId?: SubjectId;
  detail: string;
}
