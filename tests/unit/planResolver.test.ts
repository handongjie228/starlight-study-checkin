import assert from 'node:assert/strict';
import test from 'node:test';
import { listDateRange } from '../../src/core/calendar';
import { getCalendarDayMarkers, resolveDayPlan } from '../../src/core/planResolver';
import {
  LINALG_DAY_CARDS,
  LINALG_WEEK_CARDS,
  PLAN_MAX_DATE,
  PLAN_MIN_DATE,
  SPEAKING_RECORDING_MILESTONES,
  STARLIGHT_ISLAND_URL,
} from '../../src/data';
import type { SubjectDailyTask, SubjectId } from '../../src/types/plan';

function getTask(date: string, subjectId: SubjectId, mode: 'auto' | 'winter' | 'semester' | 'light_guard' = 'auto'): SubjectDailyTask {
  const bundle = resolveDayPlan(date, mode);
  const task = bundle.tasks.find((t) => t.subjectId === subjectId);
  assert.ok(task, `Expected task for ${subjectId} on ${date}`);
  return task;
}

test('full 1259-day plan continuity (2027-01-19 .. 2030-06-30) resolves cleanly with zero gaps', () => {
  const allDates = listDateRange(PLAN_MIN_DATE, PLAN_MAX_DATE);
  assert.equal(allDates.length, 1259);

  for (const date of allDates) {
    const bundle = resolveDayPlan(date, 'auto');
    assert.equal(bundle.date, date);
    assert.equal(bundle.tasks.length, 5, `Expected 5 subject tasks on ${date}`);

    const ids = bundle.tasks.map((t) => t.subjectId);
    assert.deepEqual(ids, ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking']);

    for (const task of bundle.tasks) {
      assert.ok(task.headline.length > 0, `Empty headline on ${date} for ${task.subjectId}`);
      assert.ok(task.recommendedDuration.length > 0, `Empty duration on ${date} for ${task.subjectId}`);
      assert.ok(task.fields.length >= 1, `Empty fields on ${date} for ${task.subjectId}`);
    }

    // Speaking always carries Starlight Island link & 4 micro options
    const speaking = bundle.tasks[4];
    assert.equal(speaking.isCompletedExam, false);
    assert.equal(speaking.externalLink?.url, STARLIGHT_ISLAND_URL);
    assert.equal(speaking.microOptions?.length, 4);
  }
});

test('all boundary dates resolve accurate phases, exam completions, and day indices', () => {
  // 2027-01-19: Unified Start Day
  const dStart = resolveDayPlan('2027-01-19');
  assert.equal(dStart.naturalPhase, 'winter');
  assert.equal(dStart.activeSubjectIds.length, 5);
  assert.equal(getTask('2027-01-19', 'gaoshu').dayIndex, 1);
  assert.equal(getTask('2027-01-19', 'cet6').dayIndex, 1);
  assert.equal(getTask('2027-01-19', 'wps').dayIndex, 1);
  assert.ok(dStart.specialTags.some((t) => t.type === 'start'));
  assert.ok(dStart.specialTags.some((t) => t.type === 'recording_milestone'));

  // 2027-02-12: Last day of winter
  const dWinterEnd = resolveDayPlan('2027-02-12');
  assert.equal(dWinterEnd.naturalPhase, 'winter');
  assert.equal(getTask('2027-02-12', 'cet6').dayIndex, 25);
  assert.equal(getTask('2027-02-12', 'wps').dayIndex, 25);

  // 2027-02-13: Winter -> Semester weekend transition
  const dTransition = resolveDayPlan('2027-02-13');
  assert.equal(dTransition.naturalPhase, 'transition');
  assert.ok(dTransition.specialTags.some((t) => t.type === 'transition'));
  assert.equal(getTask('2027-02-13', 'cet6').dayIndex, 26);

  // 2027-02-15: Semester start + WPS Mock 1
  const dSemester = resolveDayPlan('2027-02-15');
  assert.equal(dSemester.naturalPhase, 'semester');
  assert.equal(getTask('2027-02-15', 'gaoshu').weekCode, 'W05');
  assert.equal(getTask('2027-02-15', 'linalg').weekCode, 'W05');
  assert.equal(getTask('2027-02-15', 'cet6').dayIndex, 28);
  assert.equal(getTask('2027-02-15', 'wps').dayIndex, 28);

  // 2027-03-27: WPS Exam Day (D68)
  const dWpsExam = resolveDayPlan('2027-03-27');
  assert.equal(dWpsExam.activeSubjectIds.length, 5);
  assert.equal(getTask('2027-03-27', 'wps').isCompletedExam, false);
  assert.equal(getTask('2027-03-27', 'wps').dayIndex, 68);
  assert.ok(getTask('2027-03-27', 'wps').specialTags.some((t) => t.type === 'exam'));

  // 2027-03-28: WPS completed state
  const dPostWps = resolveDayPlan('2027-03-28');
  assert.equal(getTask('2027-03-28', 'wps').isCompletedExam, true);
  assert.ok(getTask('2027-03-28', 'wps').completedMessage?.includes('WPS'));
  assert.deepEqual(dPostWps.completedSubjectIds, ['wps']);
  assert.equal(dPostWps.activeSubjectIds.length, 4);

  // 2027-06-12: CET-6 Exam (D145) + Gaoshu Mock 3 + Linalg Escort
  const dCet6Exam = resolveDayPlan('2027-06-12');
  assert.equal(dCet6Exam.naturalPhase, 'sprint');
  assert.equal(getTask('2027-06-12', 'cet6').isCompletedExam, false);
  assert.equal(getTask('2027-06-12', 'cet6').dayIndex, 145);
  assert.ok(getTask('2027-06-12', 'cet6').specialTags.some((t) => t.type === 'exam'));

  // 2027-06-13: CET-6 completed state
  const dPostCet6 = resolveDayPlan('2027-06-13');
  assert.equal(getTask('2027-06-13', 'cet6').isCompletedExam, true);
  assert.ok(getTask('2027-06-13', 'cet6').completedMessage?.includes('650'));
  assert.deepEqual(dPostCet6.completedSubjectIds, ['cet6', 'wps']);

  // 2027-06-27: Term 1 end (Gaoshu/Linalg day 160 + recording #2)
  const dTermEnd = resolveDayPlan('2027-06-27');
  assert.equal(dTermEnd.naturalPhase, 'sprint');
  assert.equal(getTask('2027-06-27', 'gaoshu').isCompletedExam, false);
  assert.equal(getTask('2027-06-27', 'gaoshu').dayIndex, 160);
  assert.equal(getTask('2027-06-27', 'linalg').isCompletedExam, false);
  assert.ok(getTask('2027-06-27', 'speaking').specialTags.some((t) => t.type === 'recording_milestone'));

  // 2027-06-28 .. 2027-06-30: Post-exam transition into Phase 2A
  for (const transitionDate of ['2027-06-28', '2027-06-30']) {
    const dLongTrans = resolveDayPlan(transitionDate);
    assert.equal(dLongTrans.naturalPhase, 'longterm');
    assert.deepEqual(dLongTrans.activeSubjectIds, ['speaking']);
    assert.deepEqual(dLongTrans.completedSubjectIds, ['gaoshu', 'linalg', 'cet6', 'wps']);
    assert.ok(getTask(transitionDate, 'speaking').headline.includes('Phase 2A'));
  }

  // 2028-05-01: Phase 2B monthly plan
  const d2028 = resolveDayPlan('2028-05-01');
  assert.equal(d2028.naturalPhase, 'longterm');
  assert.ok(getTask('2028-05-01', 'speaking').subBadge?.includes('Phase 2B'));

  // 2030-06-15: Graduation speaking recording #8
  const dGrad = resolveDayPlan('2030-06-15');
  assert.equal(dGrad.naturalPhase, 'longterm');
  assert.ok(getTask('2030-06-15', 'speaking').subBadge?.includes('Phase 4'));
  assert.ok(getTask('2030-06-15', 'speaking').specialTags.some((t) => t.type === 'recording_milestone'));
});

test('all Acceptance Criteria mock, escort, exam, and holiday dates carry exact tags', () => {
  // 除夕 & 春节
  for (const holidayDate of ['2027-02-05', '2027-02-06']) {
    const bundle = resolveDayPlan(holidayDate);
    assert.equal(bundle.isHolidayFlexDay, true);
    assert.ok(bundle.specialTags.some((t) => t.type === 'holiday'));
    assert.equal(getCalendarDayMarkers(holidayDate).isHoliday, true);
  }

  // 高数模考日: 6/5, 6/8, 6/12, 6/24
  for (const d of ['2027-06-05', '2027-06-08', '2027-06-12', '2027-06-24']) {
    const t = getTask(d, 'gaoshu');
    assert.ok(t.specialTags.some((tag) => tag.type === 'mock'), `Expected gaoshu mock tag on ${d}`);
    assert.equal(getCalendarDayMarkers(d).hasMock, true);
  }

  // 线代模考日: 6/6, 6/10, 6/15, 6/22
  for (const d of ['2027-06-06', '2027-06-10', '2027-06-15', '2027-06-22']) {
    const t = getTask(d, 'linalg');
    assert.ok(t.specialTags.some((tag) => tag.type === 'mock'), `Expected linalg mock tag on ${d}`);
    assert.equal(getCalendarDayMarkers(d).hasMock, true);
  }

  // 线代护航日: 3/26, 6/5, 6/8, 6/12, 6/24
  for (const d of ['2027-03-26', '2027-06-05', '2027-06-08', '2027-06-12', '2027-06-24']) {
    const t = getTask(d, 'linalg');
    assert.equal(t.status, 'escort', `Expected linalg escort status on ${d}`);
    assert.ok(t.specialTags.some((tag) => tag.type === 'escort'), `Expected linalg escort tag on ${d}`);
    assert.equal(getCalendarDayMarkers(d).hasEscort, true);
  }

  // CET-6 模考日: 2/1, 3/1, 3/29, 4/26, 5/22, 6/5 & 正考 6/12
  for (const d of ['2027-02-01', '2027-03-01', '2027-03-29', '2027-04-26', '2027-05-22', '2027-06-05']) {
    const t = getTask(d, 'cet6');
    assert.ok(t.specialTags.some((tag) => tag.type === 'mock'), `Expected cet6 mock tag on ${d}`);
    assert.equal(getCalendarDayMarkers(d).hasMock, true);
  }
  assert.ok(getTask('2027-06-12', 'cet6').specialTags.some((tag) => tag.type === 'exam'));
  assert.equal(getCalendarDayMarkers('2027-06-12').hasExam, true);

  // WPS 模考日: 2/15, 3/1, 3/8, 3/15, 3/22 & 正考 3/27
  for (const d of ['2027-02-15', '2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22']) {
    const t = getTask(d, 'wps');
    assert.ok(t.specialTags.some((tag) => tag.type === 'mock'), `Expected wps mock tag on ${d}`);
    assert.equal(getCalendarDayMarkers(d).hasMock, true);
  }
  assert.ok(getTask('2027-03-27', 'wps').specialTags.some((tag) => tag.type === 'exam'));
  assert.equal(getCalendarDayMarkers('2027-03-27').hasExam, true);

  // All 8 speaking recording milestones exist and have markers
  assert.equal(SPEAKING_RECORDING_MILESTONES.length, 8);
  for (const m of SPEAKING_RECORDING_MILESTONES) {
    assert.equal(getCalendarDayMarkers(m.date).hasRecordingMilestone, true);
    const sp = getTask(m.date, 'speaking');
    assert.ok(sp.specialTags.some((tag) => tag.type === 'recording_milestone'));
  }
});

test('modeOverride switches budget and tips without altering underlying dayIndex or weekCode', () => {
  const testDate = '2027-03-10'; // Semester W08
  const autoBundle = resolveDayPlan(testDate, 'auto');
  const winterBundle = resolveDayPlan(testDate, 'winter');
  const semesterBundle = resolveDayPlan(testDate, 'semester');
  const lightBundle = resolveDayPlan(testDate, 'light_guard');

  assert.notEqual(winterBundle.modeLabel, autoBundle.modeLabel);
  assert.notEqual(lightBundle.modeLabel, semesterBundle.modeLabel);
  assert.ok(lightBundle.modeTip.includes('5 分钟微习惯版'));

  for (const bundle of [winterBundle, semesterBundle, lightBundle]) {
    assert.equal(bundle.naturalPhase, autoBundle.naturalPhase);
    for (let i = 0; i < 5; i += 1) {
      assert.equal(bundle.tasks[i].dayIndex, autoBundle.tasks[i].dayIndex);
      assert.equal(bundle.tasks[i].weekCode, autoBundle.tasks[i].weekCode);
      assert.equal(bundle.tasks[i].headline, autoBundle.tasks[i].headline);
    }
  }

  // Light guard changes budget guidance on CET-6 / Speaking
  const lightCet6 = lightBundle.tasks.find((t) => t.subjectId === 'cet6');
  const lightSpeaking = lightBundle.tasks.find((t) => t.subjectId === 'speaking');
  assert.ok(lightCet6?.recommendedDuration.includes('保底'));
  assert.ok(lightSpeaking?.recommendedDuration.includes('护航'));
});

test('speaking task exposes Starlight Island URL and 4 micro-habit options', () => {
  const speaking = getTask('2027-01-19', 'speaking');
  assert.equal(speaking.externalLink?.url, 'https://handongjie228.github.io/english-speaking-island/');
  assert.equal(speaking.microOptions?.length, 4);
  assert.deepEqual(
    speaking.microOptions?.map((o) => o.id),
    ['A', 'B', 'C', 'D']
  );
});

test('regression: 2027-03-26 WPS prep resolves as escort (not holiday) and linalg data has no literal <strong> tags', () => {
  const wpsPrep = getTask('2027-03-26', 'wps');
  assert.equal(wpsPrep.status, 'escort');
  assert.notEqual(wpsPrep.status, 'holiday');
  assert.ok(wpsPrep.specialTags.some((t) => t.type === 'escort'));
  assert.ok(!wpsPrep.specialTags.some((t) => t.type === 'holiday'));

  const dayText = JSON.stringify(LINALG_DAY_CARDS);
  const weekText = JSON.stringify(LINALG_WEEK_CARDS);
  assert.equal(dayText.includes('<strong>') || dayText.includes('</strong>'), false);
  assert.equal(weekText.includes('<strong>') || weekText.includes('</strong>'), false);
});

test('P2 & P3 audit regressions: 06-12 stagger note, unified light_guard durations, CET-6 dedup/final badge, 06-27 symmetry, 06-11 escort, uniform recording prompts', () => {
  // P2-1: 2027-06-12 Gaoshu Mock 3 warns about CET-6 exam clash
  const gaoshuJune12 = getTask('2027-06-12', 'gaoshu');
  assert.ok(gaoshuJune12.fields.some((f) => f.label === '错峰提醒'));

  // P2-6: light_guard updates recommendedDuration across ALL 5 subjects (including winter WPS)
  const lightWinter = resolveDayPlan('2027-01-25', 'light_guard');
  for (const subj of ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking'] as const) {
    const task = lightWinter.tasks.find((t) => t.subjectId === subj);
    assert.ok(
      task && /减压|保底|微习惯|护航/.test(task.recommendedDuration),
      `Expected light_guard reduced duration for ${subj}, got: ${task?.recommendedDuration}`
    );
  }

  // P3-4: CET-6 never renders duplicated "X · X" video index and labels final stage accurately
  const allCet6Dates = listDateRange('2027-01-19', '2027-06-12');
  for (const d of allCet6Dates) {
    const cet6 = getTask(d, 'cet6');
    const vidField = cet6.fields.find((f) => f.label === '视频索引');
    assert.ok(vidField);
    assert.equal(vidField.value.includes('错题 · 错题'), false, `Duplicated vidDesc on ${d}`);
    assert.equal(vidField.value.includes('CET-6 · CET-6'), false, `Duplicated vidDesc on ${d}`);
  }
  assert.ok(getTask('2027-06-06', 'cet6').subBadge?.includes('考前收口'));

  // P3-5: 2027-06-27 marks both gaoshu and linalg with exam tag
  assert.ok(getTask('2027-06-27', 'gaoshu').specialTags.some((t) => t.type === 'exam'));
  assert.ok(getTask('2027-06-27', 'linalg').specialTags.some((t) => t.type === 'exam'));

  // P3-6: 2027-06-11 speaking escort + weekly Saturday mini-test markers
  assert.equal(getCalendarDayMarkers('2027-06-11').hasEscort, true);
  assert.equal(getCalendarDayMarkers('2027-02-20').hasChapterTest, true);

  // P3-7: All 8 recording milestones keep uniform English prompt + separate Chinese milestoneNote
  for (const m of SPEAKING_RECORDING_MILESTONES) {
    assert.ok(m.prompt.startsWith('Introduce yourself'), `Expected English prompt on milestone #${m.id}`);
    assert.ok(m.milestoneNote && m.milestoneNote.length > 0, `Expected milestoneNote on milestone #${m.id}`);
  }
});
