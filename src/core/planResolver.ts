import {
  CET6_DAYS,
  CET6_EXAM_DATE,
  CET6_MOCK_DATES,
  CET6_REVIEW_DATES,
  CHUXI_DATE,
  CHUNJIE_DATE,
  GAOSHU_CHAPTER_TESTS,
  GAOSHU_DAY_CARDS,
  GAOSHU_MOCK_DATES,
  GAOSHU_WEEK_CARDS,
  LINALG_CHAPTER_TESTS,
  LINALG_DAY_CARDS,
  LINALG_ESCORT_DATES,
  LINALG_MOCK_DATES,
  LINALG_WEEK_CARDS,
  PLAN_MIN_DATE,
  SEMESTER_START_DATE,
  SPEAKING_LONGTERM_MONTHS,
  SPEAKING_MICRO_OPTIONS,
  SPEAKING_PHASE1A_DAYS,
  SPEAKING_PHASE1B_WEEKS,
  SPEAKING_RECORDING_MILESTONES,
  SPEAKING_TRANSITION_END,
  SPEAKING_TRANSITION_START,
  SPRINT_START_DATE,
  STARLIGHT_ISLAND_URL,
  SUBJECT_METAS,
  TERM1_END_DATE,
  TRANSITION_END_DATE,
  TRANSITION_START_DATE,
  WINTER_END_DATE,
  WPS_DAYS,
  WPS_EXAM_DATE,
  WPS_MOCK_DATES,
  WPS_PREP_DATE,
} from '../data';
import type {
  Cet6DayRecord,
  DailyPlanBundle,
  EffectivePhase,
  MathDayDetail,
  MathWeekDetail,
  ModePreference,
  SpecialTag,
  SubjectDailyTask,
  SubjectId,
  WpsDayRecord,
} from '../types/plan';
import {
  clampPlanDate,
  diffDays,
  getMonthKey,
  getWeekdayIndex,
  getWeekdayLabel,
} from './calendar';

const CET6_BY_DATE = new Map<string, Cet6DayRecord>(CET6_DAYS.map((d) => [d.date, d]));
const WPS_BY_DATE = new Map<string, WpsDayRecord>(WPS_DAYS.map((d) => [d.date, d]));
const SPEAKING_1A_BY_DATE = new Map(SPEAKING_PHASE1A_DAYS.map((d) => [d.date, d]));
const RECORDING_BY_DATE = new Map(SPEAKING_RECORDING_MILESTONES.map((m) => [m.date, m]));

function getNaturalPhase(date: string): EffectivePhase {
  if (date <= WINTER_END_DATE) return 'winter';
  if (date <= TRANSITION_END_DATE) return 'transition';
  if (date < SPRINT_START_DATE) return 'semester';
  if (date <= TERM1_END_DATE) return 'sprint';
  return 'longterm';
}

function getModePresentation(
  naturalPhase: EffectivePhase,
  modeOverride: ModePreference
): { modeLabel: string; modeTip: string } {
  if (modeOverride === 'winter') {
    return {
      modeLabel: '寒假强推模式（手动视图）',
      modeTip:
        '按寒假集中投入节奏提示（高数 3–4h · 线代 75–90m · CET-6 90–120m · WPS 45m · 口语 20–25m），当日任务序号与课程保持日历原貌。',
    };
  }
  if (modeOverride === 'semester') {
    return {
      modeLabel: '开学并行模式（手动视图）',
      modeTip:
        '按开学与 4 门选修并行预算提示（高数 60–90m · 线代 40–60m · CET-6 60–80m · WPS 30–40m · 口语 15–20m），为整块选修时间留足余量。',
    };
  }
  if (modeOverride === 'light_guard') {
    return {
      modeLabel: '选修/考试减压降档',
      modeTip:
        '减压护航提示：高数/线代仅保当日必做与基础题（30–45m），CET-6 保底 30m 词汇 + 15m 听力，口语自动切至「5 分钟微习惯版」，不断线即胜利！',
    };
  }

  switch (naturalPhase) {
    case 'winter':
      return {
        modeLabel: '寒假正式期（自动）',
        modeTip: '01/19–02/12 寒假集中攻克打底期，提前消化高数/线代核心新课，为开学 4 门选修课减负。',
      };
    case 'transition':
      return {
        modeLabel: '寒假→开学衔接缓冲（自动）',
        modeTip: '02/13–02/14 周末衔接：高数/线代弹性缓冲与课表对齐，CET-6 进入题型强化，WPS 刷第 3–4 套真题。',
      };
    case 'semester':
      return {
        modeLabel: '开学并行期（自动）',
        modeTip: '02/15–05/30 与 4 门选修并行：平日轻量稳定推进，周末留整块给模考与阶段小测。',
      };
    case 'sprint':
      return {
        modeLabel: '考前冲刺模拟期（自动）',
        modeTip: '05/31–06/27 冲刺阶段：高数/线代恢复逐日精准卡片并错峰模拟，6/12 六级正考前后自动护航。',
      };
    case 'longterm':
      return {
        modeLabel: '3.5 年口语进阶期（自动）',
        modeTip: '大一五门主力已收官，专注每日 30–50 分钟自然口语沉浸，稳步迈向 2030 毕业 C1+。',
      };
  }
}

function findMathDayCard(cards: MathDayDetail[], date: string): MathDayDetail | undefined {
  return cards.find((c) => {
    const end = c.endDateStr ?? c.dateStr;
    return date >= c.dateStr && date <= end;
  });
}

function findMathWeekCard(weeks: MathWeekDetail[], date: string): MathWeekDetail | undefined {
  return weeks.find((w) => date >= w.startDate && date <= w.endDate);
}

function resolveMathTask(
  subjectId: 'gaoshu' | 'linalg',
  date: string,
  weekdayIndex: number,
  modeOverride: ModePreference
): SubjectDailyTask {
  const meta = SUBJECT_METAS[subjectId];
  const dayCards = subjectId === 'gaoshu' ? GAOSHU_DAY_CARDS : LINALG_DAY_CARDS;
  const weekCards = subjectId === 'gaoshu' ? GAOSHU_WEEK_CARDS : LINALG_WEEK_CARDS;
  const mockMap = subjectId === 'gaoshu' ? GAOSHU_MOCK_DATES : LINALG_MOCK_DATES;
  const chapterMap = subjectId === 'gaoshu' ? GAOSHU_CHAPTER_TESTS : LINALG_CHAPTER_TESTS;
  const escortMap = subjectId === 'linalg' ? LINALG_ESCORT_DATES : {};

  const tags: SpecialTag[] = [];
  if (date === PLAN_MIN_DATE) {
    tags.push({ type: 'start', subjectId, label: '统一启动日', detail: `${meta.shortName} W01 第 1 天` });
  }
  if (date === CHUXI_DATE) {
    tags.push({ type: 'holiday', subjectId, label: '除夕弹性轻学', detail: '支持轻学或一键全休连胜保护' });
  } else if (date === CHUNJIE_DATE) {
    tags.push({ type: 'holiday', subjectId, label: '春节弹性轻学', detail: '支持轻学或一键全休连胜保护' });
  }
  if (date >= TRANSITION_START_DATE && date <= TRANSITION_END_DATE) {
    tags.push({ type: 'transition', subjectId, label: '开学衔接缓冲', detail: '下学期课表对齐与查漏补缺' });
  }
  if (mockMap[date]) {
    tags.push({ type: 'mock', subjectId, label: `${meta.shortName}模考日`, detail: mockMap[date] });
  }
  if (escortMap[date]) {
    tags.push({ type: 'escort', subjectId, label: `${meta.shortName}护航日`, detail: escortMap[date] });
  }
  if (chapterMap[date]) {
    const type = date === TERM1_END_DATE ? 'exam' : 'chapter_test';
    tags.push({ type, subjectId, label: `${meta.shortName}章测/节点`, detail: chapterMap[date] });
  }

  if (date > TERM1_END_DATE) {
    return {
      subjectId,
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: 'completed',
      isCompletedExam: true,
      completedMessage: `${meta.name} 已圆满收官（2027-06-27 完考）· 祝稳拿 95+！`,
      headline: '已完考收官',
      recommendedDuration: '0m（已结课）',
      fields: [
        { label: '阶段状态', value: '已完成全部 23 周 160 天学习与 3+1 套全真模拟。' },
      ],
      specialTags: tags,
    };
  }

  const dayIndex = diffDays(PLAN_MIN_DATE, date) + 1;
  const isHoliday = date === CHUXI_DATE || date === CHUNJIE_DATE;
  const isEscort = Boolean(escortMap[date]);
  const status: SubjectDailyTask['status'] = isEscort
    ? 'escort'
    : isHoliday
    ? 'holiday'
    : 'active';

  const dayCard = findMathDayCard(dayCards, date);
  if (dayCard) {
    const fields = [
      { label: '课程', value: dayCard.course },
      { label: subjectId === 'gaoshu' ? '750题' : '450题', value: dayCard.practice },
      { label: '必做', value: dayCard.must },
      { label: '注意与方法', value: `${dayCard.note} ｜ 方法：${dayCard.method}` },
    ];
    if (subjectId === 'gaoshu' && date === CET6_EXAM_DATE) {
      fields.unshift({
        label: '错峰提醒',
        value: '本日与 CET-6 正式笔试（15:00–17:25）重合：若当日参加六级正考，建议将高数模拟 3 提前至 06-11 或延后至 06-13 完成！',
      });
    }
    if (modeOverride === 'light_guard') {
      fields.unshift({
        label: '降档护航提示',
        value: '当前处于手动减压模式：优先保住「必做」与基础题（30–45m），提高题可顺延至周末。',
      });
    }
    return {
      subjectId,
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status,
      isCompletedExam: false,
      dayIndex,
      weekCode: dayCard.weekCode,
      headline: dayCard.title,
      subBadge: `${dayCard.weekCode} · ${dayCard.tag}`,
      recommendedDuration:
        modeOverride === 'light_guard' && !isHoliday
          ? '30–45m 减压保底'
          : dayCard.duration || (subjectId === 'gaoshu' ? '60–90m' : '45–60m'),
      fields,
      specialTags: tags,
    };
  }

  const weekCard = findMathWeekCard(weekCards, date);
  if (weekCard) {
    const matchedRows = weekCard.scheduleRows.filter((r) => r.weekdays.includes(weekdayIndex));
    const todayRow = matchedRows[0] ?? weekCard.scheduleRows[0];
    const fields = [
      { label: '今日排期', value: `${todayRow.dayPattern}：${todayRow.task}` },
      { label: subjectId === 'gaoshu' ? '宋浩2.0' : '宋浩视频', value: weekCard.course },
      { label: subjectId === 'gaoshu' ? '本周750题' : '本周450题', value: weekCard.practice },
      { label: '本周检查点', value: weekCard.checkpoint },
      { label: '并行提醒', value: weekCard.parallelTip },
    ];
    if (modeOverride === 'light_guard') {
      fields.unshift({
        label: '降档护航提示',
        value: '当前处于手动减压模式：只做今日核心公式卡回顾 + 3–5 道基础保温题（≤45m），不断线即可。',
      });
    } else if (modeOverride === 'winter') {
      fields.unshift({
        label: '模式提示',
        value: '已手动切换为寒假强度视图：可在完成当日周表后额外加练 1 组红黄题回炉。',
      });
    }
    return {
      subjectId,
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status,
      isCompletedExam: false,
      dayIndex,
      weekCode: weekCard.weekCode,
      headline: `${weekCard.title}（${getWeekdayLabel(date)}）`,
      subBadge: `${weekCard.weekCode} · ${weekCard.phaseTag}`,
      recommendedDuration:
        modeOverride === 'light_guard' && !isHoliday ? '30–45m 减压保底' : todayRow.duration,
      fields,
      specialTags: tags,
    };
  }

  throw new Error(`Unreachable math plan date: ${subjectId} ${date}`);
}

function resolveCet6Task(date: string, modeOverride: ModePreference): SubjectDailyTask {
  const meta = SUBJECT_METAS.cet6;
  const tags: SpecialTag[] = [];
  if (date === PLAN_MIN_DATE) {
    tags.push({ type: 'start', subjectId: 'cet6', label: 'CET-6 启动 D1', detail: '145天冲刺 650 启动' });
  }
  if (date === CHUXI_DATE || date === CHUNJIE_DATE) {
    tags.push({
      type: 'holiday',
      subjectId: 'cet6',
      label: date === CHUXI_DATE ? '除夕弹性轻学' : '春节弹性轻学',
      detail: '可选仅复习词汇/磨耳，或一键连胜保护',
    });
  }
  if (CET6_MOCK_DATES[date]) {
    tags.push({ type: 'mock', subjectId: 'cet6', label: 'CET-6 模考日', detail: CET6_MOCK_DATES[date] });
  }
  if (CET6_REVIEW_DATES[date]) {
    tags.push({ type: 'review', subjectId: 'cet6', label: 'CET-6 模考复盘', detail: CET6_REVIEW_DATES[date] });
  }
  if (date === CET6_EXAM_DATE) {
    tags.push({ type: 'exam', subjectId: 'cet6', label: 'CET-6 正式笔试', detail: '15:00–17:25 CET-6 冲刺 650 正考！' });
  }

  if (date > CET6_EXAM_DATE) {
    return {
      subjectId: 'cet6',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: 'completed',
      isCompletedExam: true,
      completedMessage: 'CET-6 已完考 · 祝冲刺 650 成功！',
      headline: 'CET-6 已完考 · 祝冲刺 650 成功',
      recommendedDuration: '0m（已完考）',
      fields: [
        { label: '结课状态', value: '已完成全部 145 天（D1–D145）词汇四轮、6 次模考与 06-12 正考。' },
      ],
      specialTags: tags,
    };
  }

  const rec = CET6_BY_DATE.get(date);
  if (!rec) {
    throw new Error(`Missing CET-6 record for ${date}`);
  }

  const isHoliday = rec.type === 'holiday';
  const status: SubjectDailyTask['status'] = isHoliday ? 'holiday' : 'active';
  const duration = isHoliday
    ? '10–15m 弹性'
    : rec.type === 'mock' || rec.type === 'exam'
    ? '145m（15:00–17:25）'
    : modeOverride === 'light_guard'
    ? '45m 减压保底档'
    : rec.type === 'winter'
    ? '90–120m'
    : '60–80m';

  const vidLabel =
    rec.vid === '—'
      ? '无新视频（以练习/复盘为主）'
      : !rec.vidDesc || rec.vidDesc.trim() === rec.vid.trim()
      ? rec.vid
      : `${rec.vid} · ${rec.vidDesc}`;

  const fields = [
    { label: '视频索引', value: vidLabel },
    { label: '训练任务', value: rec.task },
    { label: '闪过 3111 词汇', value: rec.vocab },
    { label: '必须产出', value: rec.out },
  ];
  if (modeOverride === 'light_guard' && !isHoliday) {
    fields.unshift({
      label: '忙碌日保底版',
      value: '先保住 30 分钟《闪过》词汇 + 20 分钟讲座听力精听，其余视频可顺延至次日。',
    });
  }

  const cet6StageLabel =
    rec.type === 'mock'
      ? '完整模考'
      : rec.type === 'exam'
      ? '正式笔试'
      : rec.type === 'holiday'
      ? '春节弹性'
      : rec.type === 'review'
      ? '复盘校准'
      : rec.type === 'final'
      ? '考前收口'
      : '常规推进';

  return {
    subjectId: 'cet6',
    subjectName: meta.name,
    shortName: meta.shortName,
    accentColor: meta.accentColor,
    status,
    isCompletedExam: false,
    dayIndex: rec.idx,
    headline: `D${rec.idx} · ${rec.task.slice(0, 32)}${rec.task.length > 32 ? '…' : ''}`,
    subBadge: `D${rec.idx}/145 · ${cet6StageLabel}`,
    recommendedDuration: duration,
    fields,
    specialTags: tags,
  };
}

function resolveWpsTask(date: string, modeOverride: ModePreference): SubjectDailyTask {
  const meta = SUBJECT_METAS.wps;
  const tags: SpecialTag[] = [];
  if (date === PLAN_MIN_DATE) {
    tags.push({ type: 'start', subjectId: 'wps', label: 'WPS 启动 D1', detail: '68 天稳过拿证启动' });
  }
  if (date === CHUXI_DATE || date === CHUNJIE_DATE) {
    tags.push({
      type: 'holiday',
      subjectId: 'wps',
      label: date === CHUXI_DATE ? '除夕弹性轻学' : '春节弹性轻学',
      detail: '可选仅看 10m 函数速记卡或全休保护',
    });
  }
  if (WPS_MOCK_DATES[date]) {
    tags.push({ type: 'mock', subjectId: 'wps', label: 'WPS 模考日', detail: WPS_MOCK_DATES[date] });
  }
  if (date === WPS_PREP_DATE) {
    tags.push({ type: 'escort', subjectId: 'wps', label: 'WPS 考前准备', detail: '打印准考证、核验身份证与早睡休息' });
  }
  if (date === WPS_EXAM_DATE) {
    tags.push({ type: 'exam', subjectId: 'wps', label: 'WPS 正式上机', detail: 'NCRE 第 79 次计算机二级 WPS 正式上机考试！' });
  }

  if (date > WPS_EXAM_DATE) {
    return {
      subjectId: 'wps',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: 'completed',
      isCompletedExam: true,
      completedMessage: '计算机二级 WPS 已完考拿证！',
      headline: '计算机二级 WPS 已完考拿证',
      recommendedDuration: '0m（已拿证）',
      fields: [
        { label: '结课状态', value: '已完成全部 68 天（D1–D68）真题实操、5 次模考与 03-27 上机考试！' },
      ],
      specialTags: tags,
    };
  }

  const rec = WPS_BY_DATE.get(date);
  if (!rec) {
    throw new Error(`Missing WPS record for ${date}`);
  }
  const isSpringHoliday =
    rec.type === 'holiday' && (date === CHUXI_DATE || date === CHUNJIE_DATE);
  const isPrepDay = date === WPS_PREP_DATE;
  const status: SubjectDailyTask['status'] = isSpringHoliday
    ? 'holiday'
    : isPrepDay
    ? 'escort'
    : 'active';
  const duration = isSpringHoliday
    ? '0–10m 弹性'
    : isPrepDay
    ? '15–20m 考前轻检'
    : rec.type === 'mock' || rec.type === 'exam'
    ? '120m（全真计时）'
    : modeOverride === 'light_guard'
    ? '20–25m 减压保温'
    : date < SEMESTER_START_DATE
    ? '30–50m'
    : '30–40m';

  return {
    subjectId: 'wps',
    subjectName: meta.name,
    shortName: meta.shortName,
    accentColor: meta.accentColor,
    status,
    isCompletedExam: false,
    dayIndex: rec.idx,
    headline: `D${rec.idx} · ${rec.tag}`,
    subBadge: `D${rec.idx}/68 · ${rec.tag}`,
    recommendedDuration: duration,
    fields: [
      { label: '免费视频/渠道', value: rec.res },
      { label: '当日任务', value: rec.task },
      { label: '验收标准', value: rec.out },
    ],
    specialTags: tags,
  };
}

function getPhase1BGoldenRhythm(weekdayIndex: number): string {
  if (weekdayIndex <= 3) {
    return '周一–四黄金节奏（15m）：同一期短播客听懂 → 划 2–3 个地道短语 → 影子跟读 7 分钟（重复 3 天效果翻倍）';
  }
  if (weekdayIndex === 4) {
    return '周五输出日（15m）：合上文稿，用自己的话把本周话题复述 1 遍并手机录音（1 分钟）';
  }
  return '周末实战日（20–25m）：和星光英语岛 / 语音 AI 围绕本周主题闲聊 5–8 分钟 + 完成本周 2 分钟小检验';
}

function resolveSpeakingTask(
  date: string,
  weekdayIndex: number,
  modeOverride: ModePreference
): SubjectDailyTask {
  const meta = SUBJECT_METAS.speaking;
  const tags: SpecialTag[] = [];
  const recMilestone = RECORDING_BY_DATE.get(date);
  if (recMilestone) {
    tags.push({
      type: 'recording_milestone',
      subjectId: 'speaking',
      label: `录音存档 ${recMilestone.label}`,
      detail: `${recMilestone.targetLevel} · ${recMilestone.milestoneNote ?? recMilestone.prompt}`,
    });
  }
  if (date === CHUXI_DATE || date === CHUNJIE_DATE) {
    tags.push({
      type: 'holiday',
      subjectId: 'speaking',
      label: date === CHUXI_DATE ? '除夕轻听弹性' : '春节轻听弹性',
      detail: '0–5 分钟轻听或全休不断线',
    });
  }

  const baseExtra = {
    microOptions: SPEAKING_MICRO_OPTIONS,
    externalLink: {
      label: '打开星光英语岛 ↗',
      url: STARLIGHT_ISLAND_URL,
    },
  };

  // Phase 1A daily (01/19 - 02/12)
  const p1a = SPEAKING_1A_BY_DATE.get(date);
  if (p1a) {
    return {
      subjectId: 'speaking',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: p1a.isHoliday ? 'holiday' : 'active',
      isCompletedExam: false,
      dayIndex: diffDays(PLAN_MIN_DATE, date) + 1,
      headline: `Phase 1A · ${p1a.topic}`,
      subBadge: p1a.isHoliday ? '寒假破冰 · 春节弹性' : 'Phase 1A 寒假破冰',
      recommendedDuration: modeOverride === 'light_guard' ? '5m 微习惯可选' : p1a.duration,
      fields: [
        { label: '当日口语任务', value: p1a.task },
        { label: '免费素材', value: p1a.resource },
        { label: '微习惯保底', value: '忙到起飞时可切右上角「5 分钟微习惯版（四选一）」不断线！' },
      ],
      specialTags: tags,
      ...baseExtra,
    };
  }

  // Weekend transition (02/13 - 02/14)
  if (date >= TRANSITION_START_DATE && date <= TRANSITION_END_DATE) {
    tags.push({ type: 'transition', subjectId: 'speaking', label: '寒假→开学衔接' });
    return {
      subjectId: 'speaking',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: 'active',
      isCompletedExam: false,
      dayIndex: diffDays(PLAN_MIN_DATE, date) + 1,
      headline: 'Phase 1A→1B 周末衔接：整理 10–15 个地道表达',
      subBadge: '周末衔接缓冲',
      recommendedDuration: modeOverride === 'light_guard' ? '5m 护航微习惯' : '15m 轻松整理',
      fields: [
        {
          label: '衔接任务',
          value: '把寒假 25 天攒下的 10–15 个最喜欢的地道表达整理在手机备忘录里；恭喜跨越口语最难的“启动摩擦力”！',
        },
        { label: '免费素材', value: '个人录音文件夹 + 星光英语岛情景热身' },
      ],
      specialTags: tags,
      ...baseExtra,
    };
  }

  // Phase 1B weekly (02/15 - 06/27)
  const p1bWeek = SPEAKING_PHASE1B_WEEKS.find((w) => date >= w.startDate && date <= w.endDate);
  if (p1bWeek) {
    const isMajorExamDay =
      date === WPS_PREP_DATE ||
      date === WPS_EXAM_DATE ||
      date === '2027-06-11' ||
      date === CET6_EXAM_DATE;
    const isEscort = Boolean(p1bWeek.isEscortWeek);
    if (isEscort) {
      tags.push({
        type: 'escort',
        subjectId: 'speaking',
        label: `口语${p1bWeek.rhythm}`,
        detail: isMajorExamDay ? '考前/考试当天自动护航 0–10m（可全休不断线）' : p1bWeek.microTopic,
      });
    }

    return {
      subjectId: 'speaking',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: isEscort ? 'escort' : 'active',
      isCompletedExam: false,
      dayIndex: diffDays(PLAN_MIN_DATE, date) + 1,
      weekCode: p1bWeek.weekCode,
      headline: `${p1bWeek.weekCode} · ${p1bWeek.microTopic}`,
      subBadge: `${p1bWeek.weekCode} · ${p1bWeek.rhythm}`,
      recommendedDuration: isMajorExamDay
        ? '0–10m 自动护航'
        : isEscort || modeOverride === 'light_guard'
        ? '5–15m 护航轻听'
        : weekdayIndex >= 5
        ? '20–25m'
        : '15–20m',
      fields: [
        { label: '今日节奏', value: isMajorExamDay ? '考试当天及前 1 天自动护航：只听 5 分钟喜欢的内容，也可全休！' : getPhase1BGoldenRhythm(weekdayIndex) },
        { label: '推荐素材', value: p1bWeek.resource },
        { label: '周末 2 分钟检验', value: p1bWeek.weekendCheck },
      ],
      specialTags: tags,
      ...baseExtra,
    };
  }

  // 2027-06-28 .. 2027-06-30 transition days (SPEC 3.2)
  if (date >= SPEAKING_TRANSITION_START && date <= SPEAKING_TRANSITION_END) {
    tags.push({
      type: 'transition',
      subjectId: 'speaking',
      label: 'Phase 2A 衔接过渡',
      detail: '大一期末考后放松与大二暑期过渡日（10–15m 自由听播客）',
    });
    return {
      subjectId: 'speaking',
      subjectName: meta.name,
      shortName: meta.shortName,
      accentColor: meta.accentColor,
      status: 'active',
      isCompletedExam: false,
      dayIndex: diffDays(PLAN_MIN_DATE, date) + 1,
      headline: '大一期末考后放松与 Phase 2A 过渡日',
      subBadge: '06/28–06/30 考后过渡',
      recommendedDuration: modeOverride === 'light_guard' ? '5m 护航微习惯' : '10–15m 自由放松',
      fields: [
        {
          label: '今日口语任务',
          value: '大一高数/线代/六级/WPS 已全部通关！今天只需 10–15 分钟自由听喜欢的英文播客，或整理大一下积累的地道表达，零压力衔接 7 月 Phase 2A。',
        },
        { label: '推荐素材', value: 'BBC 6 Min / All Ears English / 星光英语岛自由闲聊' },
      ],
      specialTags: tags,
      ...baseExtra,
    };
  }

  // Phase 2A - Phase 4 monthly plans (2027-07-01 .. 2030-06-30)
  const monthKey = getMonthKey(date);
  const monthly = SPEAKING_LONGTERM_MONTHS.find((m) => m.monthKeys.includes(monthKey));
  if (!monthly) {
    throw new Error(`Missing speaking monthly plan for ${date} (${monthKey})`);
  }

  return {
    subjectId: 'speaking',
    subjectName: meta.name,
    shortName: meta.shortName,
    accentColor: meta.accentColor,
    status: 'active',
    isCompletedExam: false,
    dayIndex: diffDays(PLAN_MIN_DATE, date) + 1,
    headline: `${monthly.monthLabel} · ${monthly.theme}`,
    subBadge: monthly.phaseName,
    recommendedDuration: modeOverride === 'light_guard' ? '5m 微习惯版' : monthly.dailyMinutes,
    fields: [
      { label: '核心输入 / 跟读素材', value: monthly.inputMaterial },
      { label: '真实输出训练', value: monthly.outputTraining },
      { label: '月末小里程碑', value: monthly.milestone },
    ],
    specialTags: tags,
    ...baseExtra,
  };
}

export function resolveDayPlan(
  dateStr: string,
  modeOverride: ModePreference = 'auto'
): DailyPlanBundle {
  const date = clampPlanDate(dateStr);
  const weekdayIndex = getWeekdayIndex(date);
  const weekdayLabel = getWeekdayLabel(date);
  const naturalPhase = getNaturalPhase(date);
  const { modeLabel, modeTip } = getModePresentation(naturalPhase, modeOverride);

  const isHolidayFlexDay = date === CHUXI_DATE || date === CHUNJIE_DATE;
  const holidayName =
    date === CHUXI_DATE ? '除夕' : date === CHUNJIE_DATE ? '春节' : undefined;

  const tasks: SubjectDailyTask[] = [
    resolveMathTask('gaoshu', date, weekdayIndex, modeOverride),
    resolveMathTask('linalg', date, weekdayIndex, modeOverride),
    resolveCet6Task(date, modeOverride),
    resolveWpsTask(date, modeOverride),
    resolveSpeakingTask(date, weekdayIndex, modeOverride),
  ];

  // Aggregate deduplicated specialTags
  const specialTags: SpecialTag[] = [];
  const seenKeys = new Set<string>();
  for (const t of tasks) {
    for (const tag of t.specialTags) {
      const k = `${tag.type}:${tag.subjectId ?? ''}:${tag.label}`;
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        specialTags.push(tag);
      }
    }
  }

  const activeSubjectIds: SubjectId[] = [];
  const completedSubjectIds: SubjectId[] = [];
  for (const t of tasks) {
    if (t.isCompletedExam) {
      completedSubjectIds.push(t.subjectId);
    } else {
      activeSubjectIds.push(t.subjectId);
    }
  }

  return {
    date,
    weekdayIndex,
    weekdayLabel,
    naturalPhase,
    effectiveMode: modeOverride,
    modeLabel,
    modeTip,
    isHolidayFlexDay,
    holidayName,
    specialTags,
    tasks,
    activeSubjectIds,
    completedSubjectIds,
  };
}

export interface CalendarDayMarkers {
  isHoliday: boolean;
  hasMock: boolean;
  hasExam: boolean;
  hasEscort: boolean;
  hasChapterTest: boolean;
  hasRecordingMilestone: boolean;
}

function hasSaturdayMiniTest(week: MathWeekDetail | undefined): boolean {
  if (!week) return false;
  if (/小测|章测|自测/.test(week.checkpoint)) return true;
  return week.scheduleRows.some(
    (r) => r.weekdays.includes(5) && /小测|章测|自测|闭卷/.test(r.task)
  );
}

function isWeeklyMathMiniTestSaturday(dateStr: string): boolean {
  if (dateStr < SEMESTER_START_DATE || dateStr >= SPRINT_START_DATE) return false;
  if (getWeekdayIndex(dateStr) !== 5) return false; // Saturday
  const gw = findMathWeekCard(GAOSHU_WEEK_CARDS, dateStr);
  const lw = findMathWeekCard(LINALG_WEEK_CARDS, dateStr);
  return hasSaturdayMiniTest(gw) || hasSaturdayMiniTest(lw);
}

export function getCalendarDayMarkers(dateStr: string): CalendarDayMarkers {
  return {
    isHoliday: dateStr === CHUXI_DATE || dateStr === CHUNJIE_DATE,
    hasMock: Boolean(
      GAOSHU_MOCK_DATES[dateStr] ||
        LINALG_MOCK_DATES[dateStr] ||
        CET6_MOCK_DATES[dateStr] ||
        WPS_MOCK_DATES[dateStr]
    ),
    hasExam:
      dateStr === WPS_EXAM_DATE ||
      dateStr === CET6_EXAM_DATE ||
      dateStr === TERM1_END_DATE,
    hasEscort: Boolean(
      LINALG_ESCORT_DATES[dateStr] || dateStr === WPS_PREP_DATE || dateStr === '2027-06-11'
    ),
    hasChapterTest: Boolean(
      GAOSHU_CHAPTER_TESTS[dateStr] ||
        LINALG_CHAPTER_TESTS[dateStr] ||
        isWeeklyMathMiniTestSaturday(dateStr)
    ),
    hasRecordingMilestone: RECORDING_BY_DATE.has(dateStr),
  };
}
