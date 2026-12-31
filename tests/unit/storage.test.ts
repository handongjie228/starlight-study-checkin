import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STORAGE_KEY,
  type StorageLike,
  addFocusMinutes,
  createDefaultState,
  exportBackupJson,
  loadAppState,
  parseAndMergeBackup,
  saveAppState,
  toggleFlexProtection,
  toggleSpeakingMicro,
  toggleSubjectCheckIn,
  updateDayNote,
  upsertMockScore,
  upsertRecordingLog,
} from '../../src/core/storage';

class MemoryStorage implements StorageLike {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
}

test('loadAppState and saveAppState roundtrip cleanly and handle corrupted/empty storage', () => {
  const storage = new MemoryStorage();
  const fixedNow = new Date(2027, 0, 20, 9, 30, 0);

  // Empty storage -> default state
  const emptyState = loadAppState(storage, fixedNow);
  assert.equal(emptyState.version, 1);
  assert.equal(emptyState.selectedDate, '2027-01-20');
  assert.equal(emptyState.modePreference, 'auto');

  // Corrupted JSON -> safe fallback
  storage.setItem(STORAGE_KEY, '{broken json');
  const recovered = loadAppState(storage, fixedNow);
  assert.equal(recovered.selectedDate, '2027-01-20');
  assert.deepEqual(recovered.checkIns, {});

  // Save & load roundtrip
  let state = createDefaultState(fixedNow);
  state = toggleSubjectCheckIn(state, '2027-01-20', 'gaoshu');
  state = addFocusMinutes(state, '2027-01-20', 25);
  state = updateDayNote(state, '2027-01-20', '向量积公式熟练了');
  state = upsertMockScore(state, {
    id: 'cet6-mock-1',
    subjectId: 'cet6',
    date: '2027-02-01',
    label: 'CET-6 模考 1',
    score: '562',
    updatedAt: '2027-02-01T10:00:00.000Z',
  });
  state = upsertRecordingLog(state, {
    milestoneId: 1,
    done: true,
    fluencyRating: 'B1-',
    updatedAt: '2027-01-19T12:00:00.000Z',
  });

  saveAppState(state, storage);
  const loaded = loadAppState(storage, fixedNow);
  assert.deepEqual(loaded.checkIns['2027-01-20']?.completedSubjects, ['gaoshu']);
  assert.equal(loaded.checkIns['2027-01-20']?.focusMinutes, 25);
  assert.equal(loaded.checkIns['2027-01-20']?.note, '向量积公式熟练了');
  assert.equal(loaded.mockScores['cet6-mock-1']?.score, '562');
  assert.equal(loaded.recordingLogs[1]?.done, true);
});

test('toggleFlexProtection only activates on 2027-02-05 (除夕) and 2027-02-06 (春节)', () => {
  let state = createDefaultState(new Date(2027, 1, 4, 10, 0, 0));

  // Blocked on normal date
  const unchanged = toggleFlexProtection(state, '2027-02-04');
  assert.equal(unchanged, state);
  assert.equal(unchanged.checkIns['2027-02-04'], undefined);

  // Allowed on Chuxi & Chunjie
  state = toggleFlexProtection(state, '2027-02-05');
  assert.equal(state.checkIns['2027-02-05']?.flexProtected, true);
  state = toggleFlexProtection(state, '2027-02-05');
  assert.equal(state.checkIns['2027-02-05']?.flexProtected, false);

  state = toggleFlexProtection(state, '2027-02-06');
  assert.equal(state.checkIns['2027-02-06']?.flexProtected, true);
});

test('toggleSubjectCheckIn, toggleSpeakingMicro, addFocusMinutes, and updateDayNote mutate immutably', () => {
  let state = createDefaultState(new Date(2027, 0, 19, 10, 0, 0));

  state = toggleSubjectCheckIn(state, '2027-01-19', 'cet6');
  state = toggleSubjectCheckIn(state, '2027-01-19', 'speaking');
  assert.deepEqual(state.checkIns['2027-01-19']?.completedSubjects, ['cet6', 'speaking']);

  // Untoggle one
  state = toggleSubjectCheckIn(state, '2027-01-19', 'cet6');
  assert.deepEqual(state.checkIns['2027-01-19']?.completedSubjects, ['speaking']);

  state = toggleSpeakingMicro(state, '2027-01-19');
  assert.equal(state.checkIns['2027-01-19']?.speakingMicro, true);

  state = addFocusMinutes(state, '2027-01-19', 15);
  state = addFocusMinutes(state, '2027-01-19', 25);
  state = addFocusMinutes(state, '2027-01-19', -5); // ignored
  assert.equal(state.checkIns['2027-01-19']?.focusMinutes, 40);
});

test('exportBackupJson and parseAndMergeBackup merge union without losing existing progress', () => {
  let remoteState = createDefaultState(new Date(2027, 1, 5, 10, 0, 0));
  remoteState = toggleSubjectCheckIn(remoteState, '2027-01-19', 'linalg');
  remoteState = addFocusMinutes(remoteState, '2027-01-19', 30);
  remoteState = updateDayNote(remoteState, '2027-01-19', '来自旧设备的胶囊笔记');
  remoteState = toggleFlexProtection(remoteState, '2027-02-05');
  remoteState = upsertMockScore(remoteState, {
    id: 'wps-mock-1',
    subjectId: 'wps',
    date: '2027-02-15',
    label: 'WPS 模考 1',
    score: '68',
    updatedAt: '2027-02-15T12:00:00.000Z',
  });

  const backupJson = exportBackupJson(remoteState);

  let localState = createDefaultState(new Date(2027, 1, 5, 10, 0, 0));
  localState = toggleSubjectCheckIn(localState, '2027-01-19', 'gaoshu');
  localState = addFocusMinutes(localState, '2027-01-19', 15);
  localState = toggleSubjectCheckIn(localState, '2027-01-20', 'cet6');

  const mergedResult = parseAndMergeBackup(backupJson, localState);
  assert.equal(mergedResult.ok, true);
  if (mergedResult.ok) {
    assert.equal(mergedResult.importedDays, 2);
    assert.deepEqual(mergedResult.state.checkIns['2027-01-19']?.completedSubjects, [
      'gaoshu',
      'linalg',
    ]);
    assert.equal(mergedResult.state.checkIns['2027-01-19']?.focusMinutes, 30);
    assert.equal(mergedResult.state.checkIns['2027-01-19']?.note, '来自旧设备的胶囊笔记');
    assert.deepEqual(mergedResult.state.checkIns['2027-01-20']?.completedSubjects, ['cet6']);
    assert.equal(mergedResult.state.checkIns['2027-02-05']?.flexProtected, true);
    assert.equal(mergedResult.state.mockScores['wps-mock-1']?.score, '68');
  }

  // Invalid backup payloads fail gracefully
  const invalidJson = parseAndMergeBackup('{not valid', localState);
  assert.equal(invalidJson.ok, false);

  const missingCheckIns = parseAndMergeBackup('{"app":"starlight_study_checkin"}', localState);
  assert.equal(missingCheckIns.ok, false);
});

test('saveAppState swallows storage quota/private-mode exceptions without crashing', () => {
  const failingStorage: StorageLike = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  const state = createDefaultState(new Date(2027, 0, 19, 10, 0, 0));
  assert.doesNotThrow(() => saveAppState(state, failingStorage));
});
