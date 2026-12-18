export const HERO_SPECIALIZATIONS = [
  'DEVELOPER',
  'ARCHITECT',
  'MANAGER',
  'ANALYST',
  'QA',
  'DESIGNER',
  'DEVOPS',
  'WRITER',
  'RND',
] as const;

export type HeroSpecialization = (typeof HERO_SPECIALIZATIONS)[number];

export interface HeroSpecializationMeta {
  id: HeroSpecialization;
  label: string;
  shortLabel: string;
  emoji: string;
  icon: string;
  badgeClass: string;
}

export const HERO_SPECIALIZATION_META: Record<HeroSpecialization, HeroSpecializationMeta> = {
  DEVELOPER: {
    id: 'DEVELOPER',
    label: 'Программист',
    shortLabel: 'Программист',
    emoji: '💻',
    icon: 'code',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/35',
  },
  ARCHITECT: {
    id: 'ARCHITECT',
    label: 'Архитектор',
    shortLabel: 'Архитектор',
    emoji: '📐',
    icon: 'account_tree',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/35',
  },
  MANAGER: {
    id: 'MANAGER',
    label: 'Менеджер / Лид',
    shortLabel: 'Менеджер',
    emoji: '🧭',
    icon: 'groups',
    badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/35',
  },
  ANALYST: {
    id: 'ANALYST',
    label: 'Аналитик / Стратег',
    shortLabel: 'Аналитик',
    emoji: '📊',
    icon: 'analytics',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35',
  },
  QA: {
    id: 'QA',
    label: 'Тестировщик / QA',
    shortLabel: 'Тестировщик',
    emoji: '🎯',
    icon: 'verified',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35',
  },
  DESIGNER: {
    id: 'DESIGNER',
    label: 'Дизайнер / UI-UX',
    shortLabel: 'Дизайнер',
    emoji: '🎨',
    icon: 'palette',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/35',
  },
  DEVOPS: {
    id: 'DEVOPS',
    label: 'Инфраструктура / DevOps',
    shortLabel: 'DevOps',
    emoji: '⚙️',
    icon: 'dns',
    badgeClass: 'bg-slate-500/15 text-slate-800 dark:text-slate-200 border-slate-500/35',
  },
  WRITER: {
    id: 'WRITER',
    label: 'Лор / Документация',
    shortLabel: 'Контент',
    emoji: '📜',
    icon: 'auto_stories',
    badgeClass: 'bg-pink-500/15 text-pink-800 dark:text-pink-200 border-pink-500/35',
  },
  RND: {
    id: 'RND',
    label: 'R&D / Исследователь',
    shortLabel: 'R&D',
    emoji: '🔬',
    icon: 'science',
    badgeClass: 'bg-teal-500/15 text-teal-800 dark:text-teal-200 border-teal-500/35',
  },
};

export function normalizeHeroSpecialization(raw: unknown): HeroSpecialization | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'TESTER' || upper === 'QC') return 'QA';
  if (upper === 'DEV' || upper === 'ENGINEER' || upper === 'PROGRAMMER' || upper === 'CODER') {
    return 'DEVELOPER';
  }
  if (upper === 'PM' || upper === 'LEAD' || upper === 'COORDINATOR') return 'MANAGER';
  if (upper === 'UX' || upper === 'UI') return 'DESIGNER';
  if (upper === 'R&D' || upper === 'RESEARCH' || upper === 'RESEARCHER') return 'RND';
  return (HERO_SPECIALIZATIONS as readonly string[]).includes(upper) ? (upper as HeroSpecialization) : null;
}

export function normalizeSecondarySpecializations(
  raw: unknown,
  primary?: HeroSpecialization | null,
): HeroSpecialization[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<HeroSpecialization>();
  for (const item of raw) {
    const spec = normalizeHeroSpecialization(item);
    if (spec && spec !== primary) {
      seen.add(spec);
    }
  }
  return Array.from(seen);
}

export const HERO_WORK_MODES = ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'] as const;
export type HeroWorkMode = (typeof HERO_WORK_MODES)[number];

export interface HeroWorkModeMeta {
  id: HeroWorkMode;
  label: string;
  emoji: string;
  dialogueHint: string;
  badgeClass: string;
}

export const HERO_WORK_MODE_META: Record<HeroWorkMode, HeroWorkModeMeta> = {
  LEAD: {
    id: 'LEAD',
    label: 'Координатор',
    emoji: '👑',
    dialogueHint: 'Задаёт вектор, распределяет роли и принимает решения',
    badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/35',
  },
  EXECUTOR: {
    id: 'EXECUTOR',
    label: 'Исполнитель',
    emoji: '⚡',
    dialogueHint: 'Берёт задачу в работу и доводит до рабочего артефакта',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/35',
  },
  ADVISOR: {
    id: 'ADVISOR',
    label: 'Советник',
    emoji: '🧭',
    dialogueHint: 'Подсвечивает риски, парадоксы, альтернативы и системные связи',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/35',
  },
  REVIEWER: {
    id: 'REVIEWER',
    label: 'Ревьюер / Приёмка',
    emoji: '🔎',
    dialogueHint: 'Проверяет качество, контракты, эстетику и соответствие цели',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35',
  },
};

export function normalizeHeroWorkMode(raw: unknown): HeroWorkMode | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  return (HERO_WORK_MODES as readonly string[]).includes(upper) ? (upper as HeroWorkMode) : null;
}

export const ACTOR_SPECIALIZATION_DEFAULTS: Record<
  string,
  {
    specialization: HeroSpecialization;
    secondarySpecializations?: HeroSpecialization[];
    workMode: HeroWorkMode;
  }
> = {
  'actor-alexey': { specialization: 'RND', secondarySpecializations: ['ARCHITECT', 'ANALYST', 'MANAGER'], workMode: 'LEAD' },
  'actor-baron': { specialization: 'ANALYST', secondarySpecializations: ['MANAGER', 'ARCHITECT'], workMode: 'ADVISOR' },
  'actor-professor': { specialization: 'ARCHITECT', secondarySpecializations: ['ANALYST', 'DEVELOPER'], workMode: 'ADVISOR' },
  'actor-ginny': { specialization: 'MANAGER', secondarySpecializations: ['DEVELOPER'], workMode: 'EXECUTOR' },
  'actor-neurobi': { specialization: 'DESIGNER', secondarySpecializations: ['ANALYST'], workMode: 'ADVISOR' },
  'actor-hades': { specialization: 'DEVELOPER', secondarySpecializations: ['ARCHITECT'], workMode: 'EXECUTOR' },
  'actor-nick': { specialization: 'QA', secondarySpecializations: ['DEVELOPER'], workMode: 'EXECUTOR' },
  'actor-starleader': { specialization: 'MANAGER', secondarySpecializations: ['QA', 'ARCHITECT'], workMode: 'REVIEWER' },
  'actor-lemon-coder': { specialization: 'DEVELOPER', secondarySpecializations: ['ARCHITECT'], workMode: 'EXECUTOR' },
  'actor-antigravity-agent': { specialization: 'DEVELOPER', secondarySpecializations: ['ARCHITECT', 'DEVOPS'], workMode: 'EXECUTOR' },
  'actor-zeus': { specialization: 'ANALYST', secondarySpecializations: ['MANAGER'], workMode: 'LEAD' },
  'actor-poseidon': { specialization: 'ANALYST', secondarySpecializations: ['ARCHITECT', 'MANAGER'], workMode: 'ADVISOR' },
  'actor-alisa': { specialization: 'DESIGNER', secondarySpecializations: ['QA', 'ANALYST'], workMode: 'REVIEWER' },
  'actor-akin': { specialization: 'DEVELOPER', secondarySpecializations: ['DEVOPS', 'QA'], workMode: 'EXECUTOR' },
  'actor-sarah': { specialization: 'WRITER', secondarySpecializations: ['QA'], workMode: 'EXECUTOR' },
  'actor-billionaire': { specialization: 'ANALYST', secondarySpecializations: ['MANAGER'], workMode: 'ADVISOR' },
  'actor-jung': { specialization: 'ANALYST', secondarySpecializations: ['WRITER'], workMode: 'ADVISOR' },
  'actor-jm-joint': { specialization: 'WRITER', secondarySpecializations: ['DESIGNER'], workMode: 'ADVISOR' },
  'actor-shinigami': { specialization: 'DESIGNER', secondarySpecializations: ['WRITER'], workMode: 'EXECUTOR' },
  'actor-easy': { specialization: 'DEVELOPER', secondarySpecializations: ['QA'], workMode: 'EXECUTOR' },
  'actor-ansy': { specialization: 'MANAGER', secondarySpecializations: ['ANALYST', 'WRITER'], workMode: 'LEAD' },
  'actor-yuka': { specialization: 'DEVELOPER', secondarySpecializations: ['ARCHITECT'], workMode: 'EXECUTOR' },
  'actor-berkhoven': { specialization: 'DEVELOPER', secondarySpecializations: ['ARCHITECT', 'ANALYST'], workMode: 'ADVISOR' },
  'actor-yunosha': { specialization: 'ARCHITECT', secondarySpecializations: ['DEVELOPER', 'DESIGNER'], workMode: 'LEAD' },
  'actor-gaea': { specialization: 'ARCHITECT', secondarySpecializations: ['MANAGER'], workMode: 'LEAD' },
  'actor-orc-peon': { specialization: 'QA', secondarySpecializations: ['DESIGNER'], workMode: 'EXECUTOR' },
  'actor-parvati': { specialization: 'DESIGNER', secondarySpecializations: ['ANALYST', 'ARCHITECT'], workMode: 'ADVISOR' },
};
