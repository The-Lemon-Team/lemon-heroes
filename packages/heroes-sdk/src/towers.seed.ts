import type { ArenaAccentColor } from './actors.seed';

/**
 * Canonical tower elements of the Lemon universe.
 *
 * `GENESIS` is the Main Emitter, not an elemental tower: it is kept in the
 * tower catalog (social profile, achievements, assets) but deliberately NOT
 * added to `ArenaTower`, which stays limited to the four elements used by
 * hero cards and skill matching.
 */
export type TowerElement = 'GENESIS' | 'FIRE' | 'AIR' | 'EARTH' | 'WATER';

export interface TowerProfileSeed {
  element: TowerElement;
  slug: string;
  title: string;
  shortName: string;
  emoji: string;
  subtitle: string;
  description: string;
  currencyCode: string;
  currencySymbol: string;
  currencyName: string;
  accentColor: ArenaAccentColor;
  sortOrder: number;
  isOpen: boolean;
}

export const TOWERS_SEED: TowerProfileSeed[] = [
  {
    element: 'GENESIS',
    slug: 'genesis',
    title: 'Главный Эмитент (Genesis Core)',
    shortName: 'Эмитент',
    emoji: '🏛️',
    subtitle: 'Первичная эмиссия AP / GAP / FP и общий реестр открытых задач экосистемы',
    description:
      'Главный Эмитент — точка входа в Lemon Universe: здесь рождаются баунти, распределяются награды и сходятся хроники всех башен.',
    currencyCode: 'AP',
    currencySymbol: '🍋',
    currencyName: 'Ancient Point',
    accentColor: 'amber',
    sortOrder: 0,
    isOpen: true,
  },
  {
    element: 'EARTH',
    slug: 'earth',
    title: 'Башня Земли (Earth)',
    shortName: 'Земля',
    emoji: '🜃',
    subtitle: 'Дизайн, уют, природа, арбитраж скоупа и строительный фундамент',
    description:
      'Земля хранит фундамент мира: визуальный язык, уют интерфейсов, арбитраж скоупа, строительство и долгие venture-ставки.',
    currencyCode: 'CLAY',
    currencySymbol: '🧱',
    currencyName: 'Глина',
    accentColor: 'emerald',
    sortOrder: 1,
    isOpen: true,
  },
  {
    element: 'WATER',
    slug: 'water',
    title: 'Башня Воды (Water)',
    shortName: 'Вода',
    emoji: '🜄',
    subtitle: 'Потоки данных, Mediators, реактивная шина, БД и интеграции',
    description:
      'Вода отвечает за течение смыслов: потоки данных, Flow Mediators, событийную шину, архитектуру БД и психоанализ решений.',
    currencyCode: 'DEW',
    currencySymbol: '💧',
    currencyName: 'Роса',
    accentColor: 'cyan',
    sortOrder: 2,
    isOpen: true,
  },
  {
    element: 'FIRE',
    slug: 'fire',
    title: 'Башня Огня (Fire)',
    shortName: 'Огонь',
    emoji: '🜂',
    subtitle: 'Двигатель системы, фронтенд-витрины, карточки, промо и AI',
    description:
      'Огонь разгоняет систему: исполнение движка, Watchers, секретные контракты, AI-медиа и карточки героев.',
    currencyCode: 'EMBER',
    currencySymbol: '🔥',
    currencyName: 'Искра',
    accentColor: 'rose',
    sortOrder: 3,
    isOpen: true,
  },
  {
    element: 'AIR',
    slug: 'air',
    title: 'Башня Воздуха (Air)',
    shortName: 'Воздух',
    emoji: '🜁',
    subtitle: 'Архитектура, конструктор потоков, спеки, хроники и точки сбора',
    description:
      'Воздух держит форму и смысл: архитектурные спеки, конструктор потоков, Vibe-Roomer, Pocket Cosmos и хроники.',
    currencyCode: 'WP',
    currencySymbol: '❄️',
    currencyName: 'Winter Point',
    accentColor: 'violet',
    sortOrder: 4,
    isOpen: true,
  },
];

export function resolveTowerProfile(raw: string | null | undefined): TowerProfileSeed | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  return (
    TOWERS_SEED.find(
      (tower) =>
        tower.slug === clean ||
        tower.element.toLowerCase() === clean,
    ) ?? null
  );
}
