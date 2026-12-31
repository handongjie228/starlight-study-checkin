import type { BadgeDefinition, CompanionLevelInfo } from '../types/state';

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: 'first_star',
    title: '初星启航',
    icon: '🌟',
    description: '和小星一起点亮第一颗学习星辰，开启 3.5 年长线旅程。',
    requirementText: '完成任意 1 天打卡',
  },
  {
    id: 'winter_foundation',
    title: '寒假筑基',
    icon: '❄️',
    description: '在寒假期间稳稳推进五线计划，提前消化核心负担。',
    requirementText: '寒假期间（01/19–02/14）累计打卡 ≥ 10 天',
  },
  {
    id: 'chuxi_guardian',
    title: '除夕守岁星',
    icon: '🏮',
    description: '团圆时刻也有温柔陪伴：完成春节轻学或启用连胜保护不断线。',
    requirementText: '在 2027-02-05 或 2027-02-06 完成打卡或开启连胜保护',
  },
  {
    id: 'streak_7',
    title: '七日不断线',
    icon: '🔥',
    description: '连续 7 天保持学习习惯，启动摩擦力已被彻底击碎！',
    requirementText: '最长连续打卡 ≥ 7 天',
  },
  {
    id: 'streak_30',
    title: '三十天星河',
    icon: '🌌',
    description: '一个月的持续积累，连成属于自己的夜空星河。',
    requirementText: '最长连续打卡 ≥ 30 天',
  },
  {
    id: 'streak_100',
    title: '百日长明',
    icon: '👑',
    description: '一百天不断线的坚持力，足以支撑你跨过任何大考。',
    requirementText: '最长连续打卡 ≥ 100 天（或累计打卡 ≥ 100 天）',
  },
  {
    id: 'wps_certified',
    title: 'WPS 稳过拿证',
    icon: '💻',
    description: '在 NCRE 二级 WPS 战线冲过终点，拿下第一张全国证书！',
    requirementText: '累计打卡 WPS ≥ 10 天或在 2027-03-27 考试日完成打卡',
  },
  {
    id: 'cet6_finisher',
    title: 'CET-6 冲线者',
    icon: '🎯',
    description: '145 天六级笔试备考征程圆满冲线，祝顺利 650+！',
    requirementText: '累计打卡 CET-6 ≥ 15 天或在 2027-06-12 考试日完成打卡',
  },
  {
    id: 'full_star_day',
    title: '全科满星日',
    icon: '✨',
    description: '单日将当天所有活跃科目的任务全部收入囊中！',
    requirementText: '在任意一天完成当日全部活跃科目',
  },
  {
    id: 'time_capsule_traveler',
    title: '时间胶囊旅人',
    icon: '💌',
    description: '写下第一条复盘笔记、错因编码或给 2030 年自己的时间胶囊寄语。',
    requirementText: '保存至少 1 条复盘笔记或时间胶囊寄语',
  },
];

interface LevelThreshold {
  level: number;
  title: string;
  minXp: number;
}

export const COMPANION_LEVELS: LevelThreshold[] = [
  { level: 1, title: '初遇新星', minXp: 0 },
  { level: 2, title: '晨星伙伴', minXp: 150 },
  { level: 3, title: '银河领航', minXp: 500 },
  { level: 4, title: '极光守护', minXp: 1200 },
  { level: 5, title: '毕业星海', minXp: 2500 },
];

export function computeCompanionLevel(xp: number): CompanionLevelInfo {
  const safeXp = Math.max(0, xp);
  let currentIdx = 0;
  for (let i = 0; i < COMPANION_LEVELS.length; i += 1) {
    if (safeXp >= COMPANION_LEVELS[i].minXp) {
      currentIdx = i;
    }
  }
  const current = COMPANION_LEVELS[currentIdx];
  const next = COMPANION_LEVELS[currentIdx + 1] ?? null;
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
    };
  }
  const span = next.minXp - current.minXp;
  const into = safeXp - current.minXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((into / span) * 100)));
  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPercent,
  };
}
