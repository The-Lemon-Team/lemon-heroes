import type {
  ActorSkillCategory,
  ActorSkillLevel,
  ArenaAccentColor,
  ArenaTower,
  ShowcaseAssetSlot,
} from '@lemon/heroes-sdk';

export const SHOWCASE_SLOT_TABS: Array<{
  id: 'ALL' | ShowcaseAssetSlot;
  label: string;
  icon: string;
}> = [
  { id: 'ALL', label: 'Все ассеты', icon: 'collections' },
  { id: 'HERO_BANNER', label: 'Баннеры', icon: 'panorama' },
  { id: 'ATTENTION_HOOK', label: 'Внимание', icon: 'campaign' },
  { id: 'DECISION_CARD', label: 'Для ИИ-решений', icon: 'psychology' },
  { id: 'VECTOR_EXAMPLE', label: 'Векторы', icon: 'alt_route' },
  { id: 'GALLERY', label: 'Галерея', icon: 'photo_library' },
];

export function getShowcaseSlotLabel(slot: ShowcaseAssetSlot): string {
  return SHOWCASE_SLOT_TABS.find((t) => t.id === slot)?.label ?? slot;
}

export const SKILL_CATEGORY_META: Record<
  ActorSkillCategory,
  { label: string; icon: string; badgeClass: string }
> = {
  ENGINEERING: {
    label: 'Инженерия',
    icon: 'code',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/30',
  },
  ARCHITECTURE: {
    label: 'Архитектура',
    icon: 'account_tree',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/30',
  },
  DESIGN: {
    label: 'Дизайн & Эстетика',
    icon: 'palette',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/30',
  },
  STRATEGY: {
    label: 'Стратегия & Ревью',
    icon: 'strategy',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30',
  },
  COMMUNICATION: {
    label: 'Связи & Лидерство',
    icon: 'forum',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
  },
  AI_OPS: {
    label: 'AI & Агенты',
    icon: 'smart_toy',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
  },
  CRAFT: {
    label: 'Культура & Атмосфера',
    icon: 'local_fire_department',
    badgeClass: 'bg-orange-500/15 text-orange-800 dark:text-orange-200 border-orange-500/30',
  },
};

export const SKILL_LEVEL_LABELS: Record<ActorSkillLevel, string> = {
  1: 'Базовый',
  2: 'Практик',
  3: 'Уверенный',
  4: 'Эксперт',
  5: 'Мастер',
};

export const TOWER_META: Record<ArenaTower, { label: string; icon: string; badgeClass: string }> = {
  FIRE: {
    label: 'Башня Огня (FIRE)',
    icon: 'local_fire_department',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
  },
  AIR: {
    label: 'Башня Воздуха (AIR)',
    icon: 'air',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/30',
  },
  EARTH: {
    label: 'Башня Земли (EARTH)',
    icon: 'landscape',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
  },
  WATER: {
    label: 'Башня Воды (WATER)',
    icon: 'water_drop',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/30',
  },
};

export function getAccentPillClasses(color: ArenaAccentColor | string): string {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30';
    case 'indigo':
      return 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border border-indigo-500/30';
    case 'rose':
      return 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/30';
    case 'cyan':
      return 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30';
    case 'violet':
      return 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30';
    case 'amber':
    default:
      return 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30';
  }
}
