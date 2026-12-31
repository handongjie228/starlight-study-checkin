import { CHUXI_DATE, CHUNJIE_DATE, SUBJECT_ORDER } from '../data';
import type { ModePreference, SubjectId } from '../types/plan';
import type {
  DayCheckIn,
  MockScoreRecord,
  NavTab,
  RecordingLogEntry,
  StarlightAppState,
} from '../types/state';
import { clampPlanDate, getDefaultAppDate, isValidDateStr } from './calendar';

export const STORAGE_KEY = 'starlight_study_checkin_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    const win = (globalThis as { window?: { localStorage?: StorageLike } }).window;
    return win?.localStorage ?? null;
  } catch {
    return null;
  }
}

function isValidSubjectId(value: unknown): value is SubjectId {
  return typeof value === 'string' && (SUBJECT_ORDER as string[]).includes(value);
}

function isValidModePreference(value: unknown): value is ModePreference {
  return (
    value === 'auto' ||
    value === 'winter' ||
    value === 'semester' ||
    value === 'light_guard'
  );
}

function isValidNavTab(value: unknown): value is NavTab {
  return (
    value === 'today' ||
    value === 'calendar' ||
    value === 'growth' ||
    value === 'settings'
  );
}

function sanitizeDayCheckIn(date: string, raw: unknown): DayCheckIn | null {
  if (!isValidDateStr(date) || !raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawSubjects = Array.isArray(obj.completedSubjects) ? obj.completedSubjects : [];
  const completedSubjects = Array.from(new Set(rawSubjects.filter(isValidSubjectId)));
  const flexProtected = typeof obj.flexProtected === 'boolean' ? obj.flexProtected : undefined;
  const speakingMicro = typeof obj.speakingMicro === 'boolean' ? obj.speakingMicro : undefined;
  const focusMinutes =
    typeof obj.focusMinutes === 'number' && Number.isFinite(obj.focusMinutes) && obj.focusMinutes >= 0
      ? Math.round(obj.focusMinutes)
      : undefined;
  const note = typeof obj.note === 'string' ? obj.note : undefined;
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined;

  return {
    date,
    completedSubjects,
    ...(flexProtected !== undefined ? { flexProtected } : {}),
    ...(speakingMicro !== undefined ? { speakingMicro } : {}),
    ...(focusMinutes !== undefined ? { focusMinutes } : {}),
    ...(note !== undefined ? { note } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

export function createDefaultState(now: Date = new Date()): StarlightAppState {
  return {
    version: 1,
    selectedDate: getDefaultAppDate(now),
    modePreference: 'auto',
    checkIns: {},
    mockScores: {},
    recordingLogs: {},
    activeNav: 'today',
  };
}

export function loadAppState(
  storage: StorageLike | null = getDefaultStorage(),
  now: Date = new Date()
): StarlightAppState {
  const fallback = createDefaultState(now);
  if (!storage) return fallback;

  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) return fallback;
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const checkIns: Record<string, DayCheckIn> = {};
    if (parsed.checkIns && typeof parsed.checkIns === 'object') {
      for (const [d, rec] of Object.entries(parsed.checkIns as Record<string, unknown>)) {
        const clean = sanitizeDayCheckIn(d, rec);
        if (clean) checkIns[d] = clean;
      }
    }

    const mockScores: Record<string, MockScoreRecord> = {};
    if (parsed.mockScores && typeof parsed.mockScores === 'object') {
      for (const [id, rec] of Object.entries(parsed.mockScores as Record<string, unknown>)) {
        if (rec && typeof rec === 'object') {
          const r = rec as Record<string, unknown>;
          if (
            typeof r.id === 'string' &&
            isValidSubjectId(r.subjectId) &&
            typeof r.date === 'string' &&
            typeof r.score === 'string'
          ) {
            mockScores[id] = {
              id: r.id,
              subjectId: r.subjectId,
              date: r.date,
              label: typeof r.label === 'string' ? r.label : r.id,
              score: r.score,
              errorCodes: typeof r.errorCodes === 'string' ? r.errorCodes : undefined,
              note: typeof r.note === 'string' ? r.note : undefined,
              updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date(0).toISOString(),
            };
          }
        }
      }
    }

    const recordingLogs: Record<number, RecordingLogEntry> = {};
    if (parsed.recordingLogs && typeof parsed.recordingLogs === 'object') {
      for (const [k, rec] of Object.entries(parsed.recordingLogs as Record<string, unknown>)) {
        const idNum = Number(k);
        if (Number.isInteger(idNum) && idNum >= 1 && idNum <= 8 && rec && typeof rec === 'object') {
          const r = rec as Record<string, unknown>;
          recordingLogs[idNum] = {
            milestoneId: idNum,
            done: Boolean(r.done),
            pauseCount: typeof r.pauseCount === 'string' ? r.pauseCount : undefined,
            fluencyRating: typeof r.fluencyRating === 'string' ? r.fluencyRating : undefined,
            flaw: typeof r.flaw === 'string' ? r.flaw : undefined,
            improvement: typeof r.improvement === 'string' ? r.improvement : undefined,
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date(0).toISOString(),
          };
        }
      }
    }

    return {
      version: 1,
      selectedDate:
        typeof parsed.selectedDate === 'string'
          ? clampPlanDate(parsed.selectedDate)
          : fallback.selectedDate,
      modePreference: isValidModePreference(parsed.modePreference)
        ? parsed.modePreference
        : 'auto',
      checkIns,
      mockScores,
      recordingLogs,
      activeNav: isValidNavTab(parsed.activeNav) ? parsed.activeNav : 'today',
      lastCompanionTapAt:
        typeof parsed.lastCompanionTapAt === 'string' ? parsed.lastCompanionTapAt : undefined,
    };
  } catch {
    return fallback;
  }
}

export function saveAppState(
  state: StarlightAppState,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota/private-mode errors */
  }
}

function getOrInitDay(state: StarlightAppState, date: string): DayCheckIn {
  const safeDate = clampPlanDate(date);
  return (
    state.checkIns[safeDate] ?? {
      date: safeDate,
      completedSubjects: [],
    }
  );
}

export function toggleSubjectCheckIn(
  state: StarlightAppState,
  date: string,
  subjectId: SubjectId
): StarlightAppState {
  const safeDate = clampPlanDate(date);
  const prev = getOrInitDay(state, safeDate);
  const exists = prev.completedSubjects.includes(subjectId);
  const completedSubjects = exists
    ? prev.completedSubjects.filter((s) => s !== subjectId)
    : [...prev.completedSubjects, subjectId];

  const nextDay: DayCheckIn = {
    ...prev,
    date: safeDate,
    completedSubjects,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    checkIns: {
      ...state.checkIns,
      [safeDate]: nextDay,
    },
  };
}

export function toggleFlexProtection(
  state: StarlightAppState,
  date: string
): StarlightAppState {
  const safeDate = clampPlanDate(date);
  if (safeDate !== CHUXI_DATE && safeDate !== CHUNJIE_DATE) {
    return state;
  }
  const prev = getOrInitDay(state, safeDate);
  const nextDay: DayCheckIn = {
    ...prev,
    date: safeDate,
    flexProtected: !prev.flexProtected,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    checkIns: {
      ...state.checkIns,
      [safeDate]: nextDay,
    },
  };
}

export function toggleSpeakingMicro(
  state: StarlightAppState,
  date: string
): StarlightAppState {
  const safeDate = clampPlanDate(date);
  const prev = getOrInitDay(state, safeDate);
  const nextDay: DayCheckIn = {
    ...prev,
    date: safeDate,
    speakingMicro: !prev.speakingMicro,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    checkIns: {
      ...state.checkIns,
      [safeDate]: nextDay,
    },
  };
}

export function addFocusMinutes(
  state: StarlightAppState,
  date: string,
  minutes: number
): StarlightAppState {
  const safeDate = clampPlanDate(date);
  const delta = Math.max(0, Math.round(minutes));
  if (delta <= 0) return state;
  const prev = getOrInitDay(state, safeDate);
  const nextDay: DayCheckIn = {
    ...prev,
    date: safeDate,
    focusMinutes: (prev.focusMinutes ?? 0) + delta,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    checkIns: {
      ...state.checkIns,
      [safeDate]: nextDay,
    },
  };
}

export function updateDayNote(
  state: StarlightAppState,
  date: string,
  note: string
): StarlightAppState {
  const safeDate = clampPlanDate(date);
  const prev = getOrInitDay(state, safeDate);
  const nextDay: DayCheckIn = {
    ...prev,
    date: safeDate,
    note,
    updatedAt: new Date().toISOString(),
  };

  return {
    ...state,
    checkIns: {
      ...state.checkIns,
      [safeDate]: nextDay,
    },
  };
}

export function upsertMockScore(
  state: StarlightAppState,
  record: MockScoreRecord
): StarlightAppState {
  return {
    ...state,
    mockScores: {
      ...state.mockScores,
      [record.id]: record,
    },
  };
}

export function upsertRecordingLog(
  state: StarlightAppState,
  entry: RecordingLogEntry
): StarlightAppState {
  return {
    ...state,
    recordingLogs: {
      ...state.recordingLogs,
      [entry.milestoneId]: entry,
    },
  };
}

export interface BackupEnvelope {
  app: 'starlight_study_checkin';
  version: 1;
  exportedAt: string;
  state: StarlightAppState;
}

export function exportBackupJson(state: StarlightAppState): string {
  const payload: BackupEnvelope = {
    app: 'starlight_study_checkin',
    version: 1,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndMergeBackup(
  rawJson: string,
  currentState: StarlightAppState
):
  | { ok: true; state: StarlightAppState; importedDays: number }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: '备份文件不是有效的 JSON 对象。' };
    }

    // Support both wrapped BackupEnvelope and raw StarlightAppState
    const candidateState =
      parsed.app === 'starlight_study_checkin' && parsed.state && typeof parsed.state === 'object'
        ? (parsed.state as Record<string, unknown>)
        : parsed;

    if (!candidateState.checkIns || typeof candidateState.checkIns !== 'object') {
      return { ok: false, error: '备份文件缺少 checkIns 打卡数据。' };
    }

    const mergedCheckIns: Record<string, DayCheckIn> = { ...currentState.checkIns };
    let importedDays = 0;

    for (const [d, rawRec] of Object.entries(
      candidateState.checkIns as Record<string, unknown>
    )) {
      const clean = sanitizeDayCheckIn(d, rawRec);
      if (!clean) continue;
      importedDays += 1;

      const existing = mergedCheckIns[d];
      if (!existing) {
        mergedCheckIns[d] = clean;
      } else {
        const unionSubjects = Array.from(
          new Set([...existing.completedSubjects, ...clean.completedSubjects])
        );
        const mergedFocus = Math.max(existing.focusMinutes ?? 0, clean.focusMinutes ?? 0);
        const mergedNote =
          clean.note && clean.note.trim().length > 0 ? clean.note : existing.note;

        mergedCheckIns[d] = {
          date: d,
          completedSubjects: unionSubjects,
          flexProtected: Boolean(existing.flexProtected || clean.flexProtected),
          speakingMicro:
            clean.speakingMicro !== undefined ? clean.speakingMicro : existing.speakingMicro,
          ...(mergedFocus > 0 ? { focusMinutes: mergedFocus } : {}),
          ...(mergedNote !== undefined ? { note: mergedNote } : {}),
          updatedAt: clean.updatedAt ?? existing.updatedAt ?? new Date().toISOString(),
        };
      }
    }

    const mergedMockScores: Record<string, MockScoreRecord> = {
      ...currentState.mockScores,
    };
    if (candidateState.mockScores && typeof candidateState.mockScores === 'object') {
      for (const [id, rawMock] of Object.entries(
        candidateState.mockScores as Record<string, unknown>
      )) {
        if (rawMock && typeof rawMock === 'object') {
          const r = rawMock as Record<string, unknown>;
          if (
            typeof r.id === 'string' &&
            isValidSubjectId(r.subjectId) &&
            typeof r.date === 'string' &&
            typeof r.score === 'string'
          ) {
            mergedMockScores[id] = {
              id: r.id,
              subjectId: r.subjectId,
              date: r.date,
              label: typeof r.label === 'string' ? r.label : r.id,
              score: r.score,
              errorCodes: typeof r.errorCodes === 'string' ? r.errorCodes : undefined,
              note: typeof r.note === 'string' ? r.note : undefined,
              updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
            };
          }
        }
      }
    }

    const mergedRecordings: Record<number, RecordingLogEntry> = {
      ...currentState.recordingLogs,
    };
    if (candidateState.recordingLogs && typeof candidateState.recordingLogs === 'object') {
      for (const [k, rawLog] of Object.entries(
        candidateState.recordingLogs as Record<string, unknown>
      )) {
        const idNum = Number(k);
        if (Number.isInteger(idNum) && idNum >= 1 && idNum <= 8 && rawLog && typeof rawLog === 'object') {
          const r = rawLog as Record<string, unknown>;
          mergedRecordings[idNum] = {
            milestoneId: idNum,
            done: Boolean(r.done),
            pauseCount: typeof r.pauseCount === 'string' ? r.pauseCount : undefined,
            fluencyRating: typeof r.fluencyRating === 'string' ? r.fluencyRating : undefined,
            flaw: typeof r.flaw === 'string' ? r.flaw : undefined,
            improvement: typeof r.improvement === 'string' ? r.improvement : undefined,
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
          };
        }
      }
    }

    return {
      ok: true,
      importedDays,
      state: {
        ...currentState,
        checkIns: mergedCheckIns,
        mockScores: mergedMockScores,
        recordingLogs: mergedRecordings,
      },
    };
  } catch {
    return { ok: false, error: '无法解析备份 JSON，请确认文件格式正确。' };
  }
}
