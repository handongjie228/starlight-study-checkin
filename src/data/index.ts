import type { QuickKeyDate, SubjectId, SubjectMeta } from '../types/plan';

export { GAOSHU_DAY_CARDS, GAOSHU_ROADMAP, GAOSHU_WEEK_CARDS } from './gaoshu';
export { LINALG_DAY_CARDS, LINALG_ROADMAP, LINALG_WEEK_CARDS } from './linalg';
export { CET6_DAYS, CET6_VIDEO_INDEX } from './cet6';
export { WPS_DAYS } from './wps';
export {
  SPEAKING_LONGTERM_MONTHS,
  SPEAKING_MICRO_OPTIONS,
  SPEAKING_PHASE1A_DAYS,
  SPEAKING_PHASE1B_WEEKS,
  SPEAKING_RECORDING_MILESTONES,
  STARLIGHT_ISLAND_URL,
} from './speaking';
export { BADGE_DEFINITIONS, COMPANION_LEVELS, computeCompanionLevel } from './badges';

export const PLAN_MIN_DATE = '2027-01-19';
export const PLAN_MAX_DATE = '2030-06-30';
export const WINTER_END_DATE = '2027-02-12';
export const TRANSITION_START_DATE = '2027-02-13';
export const TRANSITION_END_DATE = '2027-02-14';
export const SEMESTER_START_DATE = '2027-02-15';
export const SPRINT_START_DATE = '2027-05-31';
export const TERM1_END_DATE = '2027-06-27';
export const SPEAKING_TRANSITION_START = '2027-06-28';
export const SPEAKING_TRANSITION_END = '2027-06-30';
export const LONGTERM_START_DATE = '2027-07-01';

export const CHUXI_DATE = '2027-02-05';
export const CHUNJIE_DATE = '2027-02-06';

export const SUBJECT_ORDER: SubjectId[] = ['gaoshu', 'linalg', 'cet6', 'wps', 'speaking'];

export const SUBJECT_METAS: Record<SubjectId, SubjectMeta> = {
  gaoshu: {
    id: 'gaoshu',
    name: '高等数学（下册）95+',
    shortName: '高数下',
    startDate: '2027-01-19',
    endDate: '2027-06-27',
    totalLabel: '160 天（W01–W23）',
    winterBudget: '3–4 小时/天',
    semesterBudget: '平日 60–90m / 周末 90–120m',
    goalLabel: '2027-06 期末 95+',
    accentColor: '#8FA8FF',
  },
  linalg: {
    id: 'linalg',
    name: '线性代数 95+',
    shortName: '线代',
    startDate: '2027-01-19',
    endDate: '2027-06-27',
    totalLabel: '160 天（W01–W23）',
    winterBudget: '75–90 分钟/天',
    semesterBudget: '平日 40–60m / 周末 60–90m',
    goalLabel: '2027-06 期末 95+',
    accentColor: '#7BD8B8',
  },
  cet6: {
    id: 'cet6',
    name: 'CET-6 冲刺 650',
    shortName: 'CET-6',
    startDate: '2027-01-19',
    endDate: '2027-06-12',
    totalLabel: '145 天（D1–D145）',
    winterBudget: '90–120 分钟/天',
    semesterBudget: '60–80m/天（忙碌日保底 45m）',
    goalLabel: '2027-06-12 笔试冲 650',
    accentColor: '#B69BFF',
  },
  wps: {
    id: 'wps',
    name: '计算机二级 WPS 稳过',
    shortName: '二级WPS',
    startDate: '2027-01-19',
    endDate: '2027-03-27',
    totalLabel: '68 天（D1–D68）',
    winterBudget: '30–50 分钟/天',
    semesterBudget: '30–40 分钟/天',
    goalLabel: '2027-03-27 上机拿证',
    accentColor: '#FFD875',
  },
  speaking: {
    id: 'speaking',
    name: '大学 3.5 年英语口语',
    shortName: '英语口语',
    startDate: '2027-01-19',
    endDate: '2030-06-30',
    totalLabel: '3.5 年（7 学期）',
    winterBudget: '20–25 分钟/天（Phase 1A）',
    semesterBudget: '15–20m/天（大二起 35–50m）',
    goalLabel: '2030-06 毕业达 C1+',
    accentColor: '#FFA8CF',
  },
};

// Special Date Registries (SPEC Section 3.3)
export const GAOSHU_MOCK_DATES: Record<string, string> = {
  '2027-06-05': '高数模拟 1（定位卷 · 目标 ≥85）',
  '2027-06-08': '高数模拟 2（目标 ≥90）',
  '2027-06-12': '高数模拟 3（目标 93–95｜与 CET-6 正考同日，建议提前至 06-11 或延后至 06-13 错峰完成）',
  '2027-06-24': '高数最后全真卷（全仿真定型）',
};

export const GAOSHU_CHAPTER_TESTS: Record<string, string> = {
  '2027-01-24': '第8章闭卷章测（向量几何 · 目标85+）',
  '2027-01-31': '第9章闭卷章测（多元微分 · 目标85+）',
  '2027-02-07': '第10章闭卷章测（重积分 · 目标85+）',
  '2027-02-11': '常微分方程闭卷章测（目标85+）',
  '2027-02-12': '寒假四大模块综合自测（目标82+）',
  '2027-03-27': '第11章闭卷章测（曲线曲面积分 · 目标85+）',
  '2027-03-28': '第11章章测复盘收官',
  '2027-04-17': '高数期中/阶段综合自测（目标88+）',
  '2027-04-18': '高数期中自测复盘',
  '2027-06-27': '高数考前预演 / 期末考试窗口',
};

export const LINALG_MOCK_DATES: Record<string, string> = {
  '2027-06-06': '线代模拟 1（错峰定位卷 · 目标 ≥85）',
  '2027-06-10': '线代模拟 2（错峰 · 目标 ≥90）',
  '2027-06-15': '线代模拟 3（错峰 · 目标 93–95）',
  '2027-06-22': '线代最后全真卷（错峰定型）',
};

export const LINALG_ESCORT_DATES: Record<string, string> = {
  '2027-03-26': '线代跨科护航日：护航次日 WPS 考试（仅 15m）',
  '2027-06-05': '线代跨科护航日：护航高数模拟 1（仅 20m）',
  '2027-06-08': '线代跨科护航日：护航高数模拟 2（仅 20m）',
  '2027-06-12': '线代跨科护航日：护航 CET-6 正考（0–20m 可全休）',
  '2027-06-24': '线代跨科护航日：护航高数全真卷（仅 15–20m）',
};

export const LINALG_CHAPTER_TESTS: Record<string, string> = {
  '2027-01-24': '第1章闭卷章测（行列式 · 目标85+）',
  '2027-01-31': '第2章闭卷章测（矩阵 · 目标85+）',
  '2027-02-07': '第3章闭卷章测（向量组 · 目标85+）',
  '2027-02-11': '第4章闭卷章测（方程组 · 目标85+）',
  '2027-02-12': '线代前四章综合自测（目标82+）',
  '2027-03-06': '第5章闭卷章测（特征值 · 目标85+）',
  '2027-03-07': '第5章章测复盘与正交模板定型',
  '2027-03-27': '第6章小测前6题（WPS考后轻松练）',
  '2027-03-28': '第6章章测收官与复盘（六章全收官！）',
  '2027-04-17': '线代期中/阶段闭卷自测（目标88+）',
  '2027-04-18': '线代阶段自测复盘',
  '2027-06-27': '线代考前预演 / 期末考试窗口',
};

export const CET6_MOCK_DATES: Record<string, string> = {
  '2027-02-01': 'CET-6 模考 1（15:00–17:25 · 定位目标 540+）',
  '2027-03-01': 'CET-6 模考 2（15:00–17:25 · 目标 570+）',
  '2027-03-29': 'CET-6 模考 3（验证写译提分 · 目标 590+）',
  '2027-04-26': 'CET-6 模考 4（15:00–17:25 · 目标 610+）',
  '2027-05-22': 'CET-6 模考 5（关键定型模考 · 目标 625+）',
  '2027-06-05': 'CET-6 模考 6（最后全真演练 · 目标 635+）',
};

export const CET6_REVIEW_DATES: Record<string, string> = {
  '2027-02-02': 'CET-6 模考 1 逐题复盘（V/P/G/S/L 错因表）',
  '2027-03-02': 'CET-6 模考 2 逐题复盘 + 写译重写',
  '2027-03-30': 'CET-6 模考 3 逐题复盘 + 锁定三大弱项',
  '2027-04-27': 'CET-6 模考 4 逐题复盘 + 卡壳句式补强',
  '2027-05-23': 'CET-6 模考 5 深度复盘 + 最后 2 周清单',
  '2027-06-06': 'CET-6 模考 6 逐题复盘 + 防错 5 条',
};

export const CET6_EXAM_DATE = '2027-06-12';

export const WPS_MOCK_DATES: Record<string, string> = {
  '2027-02-15': 'WPS 第 1 次模考（120m 全真 · 目标 55+）',
  '2027-03-01': 'WPS 第 2 次模考（真题第 9 套 · 目标 65+）',
  '2027-03-08': 'WPS 第 3 次模考（真题第 12 套 · 目标 70+）',
  '2027-03-15': 'WPS 第 4 次模考（真题第 14 套 · 目标 75+）',
  '2027-03-22': 'WPS 第 5 次模考（稳过定型 75–85+）',
};

export const WPS_PREP_DATE = '2027-03-26';
export const WPS_EXAM_DATE = '2027-03-27';

export const QUICK_KEY_DATES: QuickKeyDate[] = [
  { date: '2027-01-19', label: '01/19 启动日', category: 'milestone', detail: '五线计划统一启动 + 口语基线录音 #1' },
  { date: '2027-02-01', label: '02/01 六级模考1', category: 'mock', subjectId: 'cet6', detail: 'CET-6 第 1 次完整模考' },
  { date: '2027-02-05', label: '02/05 除夕弹性', category: 'holiday', detail: '除夕弹性轻学 / 一键全休连胜保护' },
  { date: '2027-02-06', label: '02/06 春节弹性', category: 'holiday', detail: '正月初一弹性轻学 / 连胜保护' },
  { date: '2027-02-12', label: '02/12 寒假收官', category: 'milestone', detail: '寒假 25 天正式收官 + 四模块自测' },
  { date: '2027-02-15', label: '02/15 开学&WPS模考1', category: 'mock', subjectId: 'wps', detail: '开学并行期起点 + WPS 第 1 次模考' },
  { date: '2027-03-01', label: '03/01 双科模考2', category: 'mock', detail: 'CET-6 模考 2 + WPS 模考 2' },
  { date: '2027-03-08', label: '03/08 WPS模考3', category: 'mock', subjectId: 'wps', detail: 'WPS 第 3 次模考（目标 70+）' },
  { date: '2027-03-15', label: '03/15 WPS模考4', category: 'mock', subjectId: 'wps', detail: 'WPS 第 4 次模考（目标 75+）' },
  { date: '2027-03-22', label: '03/22 WPS模考5', category: 'mock', subjectId: 'wps', detail: 'WPS 第 5 次模考 + 二级护航周开启' },
  { date: '2027-03-26', label: '03/26 考前护航', category: 'escort', detail: 'WPS 考前准备 + 线代/口语护航降档' },
  { date: '2027-03-27', label: '03/27 WPS正考', category: 'exam', subjectId: 'wps', detail: 'NCRE 第 79 次计算机二级 WPS 上机正考' },
  { date: '2027-03-29', label: '03/29 六级模考3', category: 'mock', subjectId: 'cet6', detail: 'CET-6 第 3 次模考（目标 590+）' },
  { date: '2027-04-26', label: '04/26 六级模考4', category: 'mock', subjectId: 'cet6', detail: 'CET-6 第 4 次模考（目标 610+）' },
  { date: '2027-05-22', label: '05/22 六级模考5', category: 'mock', subjectId: 'cet6', detail: 'CET-6 第 5 次模考（目标 625+）' },
  { date: '2027-06-05', label: '06/05 高数1&六级6', category: 'mock', detail: '高数模拟 1 + CET-6 模考 6 + 线代护航' },
  { date: '2027-06-06', label: '06/06 线代模考1', category: 'mock', subjectId: 'linalg', detail: '线代错峰模拟 1（定位卷）' },
  { date: '2027-06-08', label: '06/08 高数模考2', category: 'mock', subjectId: 'gaoshu', detail: '高数模拟 2（目标 90+）+ 线代护航' },
  { date: '2027-06-10', label: '06/10 线代模考2', category: 'mock', subjectId: 'linalg', detail: '线代错峰模拟 2（目标 90+）' },
  { date: '2027-06-11', label: '06/11 六级前护航', category: 'escort', subjectId: 'speaking', detail: 'CET-6 考前 1 天 · 口语自动护航轻听/可全休' },
  { date: '2027-06-12', label: '06/12 六级&高数3', category: 'exam', subjectId: 'cet6', detail: 'CET-6 笔试正考 + 高数模拟 3（建议错峰）+ 线代/口语护航' },
  { date: '2027-06-15', label: '06/15 线代模考3', category: 'mock', subjectId: 'linalg', detail: '线代错峰模拟 3（目标 93–95）' },
  { date: '2027-06-22', label: '06/22 线代全真', category: 'mock', subjectId: 'linalg', detail: '线代最后全真卷（错峰）' },
  { date: '2027-06-24', label: '06/24 高数全真', category: 'mock', subjectId: 'gaoshu', detail: '高数最后全真卷 + 线代护航' },
  { date: '2027-06-27', label: '06/27 学期收官', category: 'milestone', detail: '高数/线代收官 + 口语半年录音 #2' },
  { date: '2027-06-28', label: '06/28 考后过渡', category: 'milestone', subjectId: 'speaking', detail: '大一考后放松与 Phase 2A 过渡' },
  { date: '2030-06-15', label: '2030 毕业录音', category: 'milestone', subjectId: 'speaking', detail: '毕业 3.5 年口语终极存档 #8 (C1+)' },
];
