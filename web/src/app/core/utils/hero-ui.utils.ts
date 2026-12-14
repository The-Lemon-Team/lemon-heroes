import {
  GUILD_RANK_META,
  type ActorSkillCategory,
  type ActorSkillLevel,
  type ArenaAccentColor,
  type ArenaTower,
  type GuildRank,
  type HeroCardRarity,
  type HeroCardType,
  type HeroFeedEventKind,
  type HeroPhraseKind,
  type HeroPortfolioWorkType,
  type ShowcaseAssetSlot,
} from '@lemon/heroes-sdk';

export function getHeroRankBadge(rank?: GuildRank | null, fallbackLabel?: string | null): string {
  if (rank && GUILD_RANK_META[rank]) {
    return GUILD_RANK_META[rank].badge;
  }
  return fallbackLabel || GUILD_RANK_META.INITIATE.badge;
}

const AUDIO_EXT_RE = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)(\?.*)?$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|mkv|avi|m4v)(\?.*)?$/i;

export interface MediaTypeCandidate {
  mimeType?: string | null;
  url?: string | null;
  filename?: string | null;
  kind?: string | null;
}

export function isAudioMedia(item?: MediaTypeCandidate | null): boolean {
  if (!item) return false;
  if (item.kind === 'AUDIO') return true;
  const mime = (item.mimeType || '').toLowerCase();
  if (mime.startsWith('audio/')) return true;
  return AUDIO_EXT_RE.test(item.url || '') || AUDIO_EXT_RE.test(item.filename || '');
}

export function isVideoMedia(item?: MediaTypeCandidate | null): boolean {
  if (!item) return false;
  if (item.kind === 'VIDEO') return true;
  const mime = (item.mimeType || '').toLowerCase();
  if (mime.startsWith('video/')) return true;
  return VIDEO_EXT_RE.test(item.url || '') || VIDEO_EXT_RE.test(item.filename || '');
}

export function isImageMedia(item?: MediaTypeCandidate | null): boolean {
  if (!item) return false;
  return !isAudioMedia(item) && !isVideoMedia(item);
}

export function getFeedEventKindMeta(
  kind?: HeroFeedEventKind | null,
): { label: string; icon: string; badgeClass: string } | null {
  switch (kind) {
    case 'hero_created':
      return {
        label: 'Новый герой',
        icon: 'person_add',
        badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30',
      };
    case 'hero_updated':
      return {
        label: 'Обновлено описание',
        icon: 'edit_note',
        badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border border-indigo-500/30',
      };
    case 'avatar_updated':
      return {
        label: 'Новый аватар',
        icon: 'face',
        badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30',
      };
    case 'skill_upserted':
      return {
        label: 'Навык',
        icon: 'bolt',
        badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30',
      };
    case 'media_added':
      return {
        label: 'Новые картинки',
        icon: 'collections',
        badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30',
      };
    case 'music_added':
      return {
        label: 'Новая музыка',
        icon: 'music_note',
        badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/30',
      };
    case 'card_created':
    case 'card_updated':
      return {
        label: kind === 'card_created' ? 'Новая лор-карточка' : 'Обновление лор-карточки',
        icon: 'auto_stories',
        badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30',
      };
    case 'portfolio_created':
    case 'portfolio_updated':
      return {
        label: kind === 'portfolio_created' ? 'Работа в портфолио' : 'Обновление портфолио',
        icon: 'work_history',
        badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30',
      };
    case 'tower_changed':
      return {
        label: 'Башня',
        icon: 'castle',
        badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30',
      };
    case 'rank_changed':
      return {
        label: 'Звание',
        icon: 'workspace_premium',
        badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30',
      };
    case 'waypoint_updated':
      return {
        label: 'Waypoint',
        icon: 'explore',
        badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30',
      };
    case 'task_completed':
      return {
        label: 'Задача закрыта',
        icon: 'task_alt',
        badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30',
      };
    case 'achievement_awarded':
      return {
        label: 'Достижение',
        icon: 'emoji_events',
        badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30',
      };
    case 'manual':
    default:
      return null;
  }
}

export const SHOWCASE_SLOT_TABS: Array<{
  id: 'ALL' | ShowcaseAssetSlot;
  label: string;
  icon: string;
}> = [
  { id: 'ALL', label: 'Все ассеты', icon: 'collections' },
  { id: 'SKIN_ERA', label: 'Скины и Эпохи', icon: 'palette' },
  { id: 'HERO_BANNER', label: 'Баннеры', icon: 'panorama' },
  { id: 'ATTENTION_HOOK', label: 'Внимание', icon: 'campaign' },
  { id: 'DECISION_CARD', label: 'Для ИИ-решений', icon: 'psychology' },
  { id: 'VECTOR_EXAMPLE', label: 'Векторы', icon: 'alt_route' },
  { id: 'GALLERY', label: 'Галерея', icon: 'photo_library' },
];

export function getShowcaseSlotLabel(slot: ShowcaseAssetSlot): string {
  return SHOWCASE_SLOT_TABS.find((t) => t.id === slot)?.label ?? slot;
}

/** Russian pluralization helper: pluralizeRu(2, 'зона', 'зоны', 'зон') -> '2 зоны' */
export function pluralizeRu(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(Math.floor(Number.isFinite(count) ? count : 0));
  const mod100 = n % 100;
  const mod10 = n % 10;
  let form = many;
  if (mod100 < 11 || mod100 > 14) {
    if (mod10 === 1) form = one;
    else if (mod10 >= 2 && mod10 <= 4) form = few;
  }
  return `${count} ${form}`;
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

/** Normalizes skill tag arrays or delimited strings into trimmed unique tokens. */
export function normalizeSkillTags(tags: string[] | string | null | undefined): string[] {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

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

export const HERO_CARD_TYPE_TABS: Array<{
  id: 'ALL' | HeroCardType;
  label: string;
  shortLabel: string;
  icon: string;
  badgeClass: string;
  overlayClass: string;
}> = [
  {
    id: 'ALL',
    label: 'Все лор-истории',
    shortLabel: 'Все',
    icon: 'auto_stories',
    badgeClass: 'bg-surface-container-high text-on-surface border-outline-variant/30',
    overlayClass: 'bg-slate-950/80 text-slate-100 border-white/20',
  },
  {
    id: 'ERA',
    label: 'Хроники эпох (ERA)',
    shortLabel: 'Хроника эпохи',
    icon: 'history_edu',
    badgeClass: 'bg-violet-500/20 text-violet-800 dark:text-violet-200 border-violet-500/40',
    overlayClass: 'bg-slate-950/85 text-violet-200 border-violet-400/50',
  },
  {
    id: 'DECISION',
    label: 'Мифы и пути (MYTH)',
    shortLabel: 'Миф · Путь',
    icon: 'psychology',
    badgeClass: 'bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-500/40',
    overlayClass: 'bg-slate-950/85 text-amber-300 border-amber-400/50',
  },
  {
    id: 'IDENTITY',
    label: 'Легенды героя',
    shortLabel: 'Легенда',
    icon: 'badge',
    badgeClass: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-500/40',
    overlayClass: 'bg-slate-950/85 text-emerald-300 border-emerald-400/50',
  },
];

export const LORE_LEGENDARITY_META: Record<
  HeroCardRarity,
  { label: string; shortLabel: string; subtitle: string }
> = {
  COMMON: { label: 'Обычная (COMMON)', shortLabel: 'Обычная', subtitle: 'Повседневная заметка эпохи' },
  RARE: { label: 'Памятная (RARE)', shortLabel: 'Памятная', subtitle: 'Заметный поворот в истории' },
  EPIC: { label: 'Эпическая (EPIC)', shortLabel: 'Эпическая', subtitle: 'Ключевая глава эпохи' },
  MYTHIC: { label: 'Мифическая (MYTHIC)', shortLabel: 'Мифическая', subtitle: 'Легендарное событие, ставшее мифом' },
};

export function getLoreLegendarityLabel(rarity: HeroCardRarity): string {
  return LORE_LEGENDARITY_META[rarity]?.shortLabel ?? rarity;
}

export const PORTFOLIO_WORK_TYPE_META: Record<
  HeroPortfolioWorkType,
  { label: string; shortLabel: string; icon: string; badgeClass: string }
> = {
  EXAMPLE: {
    label: 'Пример приёма',
    shortLabel: 'Пример',
    icon: 'auto_awesome',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/35',
  },
  CASE: {
    label: 'Кейс / Работа',
    shortLabel: 'Кейс',
    icon: 'work_history',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35',
  },
  CONCEPT: {
    label: 'Концепт / Метод',
    shortLabel: 'Концепт',
    icon: 'lightbulb',
    badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/35',
  },
  SYNERGY: {
    label: 'Синергия скиллов',
    shortLabel: 'Синергия',
    icon: 'hub',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/35',
  },
};

export const HERO_PHRASE_KIND_META: Record<
  HeroPhraseKind,
  { label: string; icon: string; cardClass: string; badgeClass: string; quoteClass: string }
> = {
  paradox: {
    label: 'Парадокс',
    icon: 'all_inclusive',
    cardClass: 'bg-violet-500/[0.06] border-violet-500/25',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/30',
    quoteClass: 'border-violet-500/60',
  },
  quote: {
    label: 'Цитата',
    icon: 'format_quote',
    cardClass: 'bg-amber-500/[0.06] border-amber-500/25',
    badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/30',
    quoteClass: 'border-amber-500/60',
  },
  support: {
    label: 'Поддержка',
    icon: 'handshake',
    cardClass: 'bg-emerald-500/[0.06] border-emerald-500/25',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
    quoteClass: 'border-emerald-500/60',
  },
  counter: {
    label: 'Возражение',
    icon: 'bolt',
    cardClass: 'bg-rose-500/[0.06] border-rose-500/25',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
    quoteClass: 'border-rose-500/60',
  },
};

export function getHeroCardTypeMeta(cardType: HeroCardType): {
  label: string;
  shortLabel: string;
  icon: string;
  badgeClass: string;
  overlayClass: string;
} {
  if (cardType === 'SKIN') {
    return HERO_CARD_TYPE_TABS.find((t) => t.id === 'ERA')!;
  }
  return HERO_CARD_TYPE_TABS.find((t) => t.id === cardType) ?? HERO_CARD_TYPE_TABS[0];
}

export function getCardRarityBadgeClass(rarity: HeroCardRarity): string {
  switch (rarity) {
    case 'MYTHIC':
      return 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40';
    case 'EPIC':
      return 'bg-violet-500/20 text-violet-800 dark:text-violet-200 border-violet-500/40';
    case 'RARE':
      return 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border-cyan-500/40';
    default:
      return 'bg-surface-container-high text-on-surface-variant border-outline-variant/30';
  }
}

export function getCardOverlayRarityBadgeClass(rarity: HeroCardRarity): string {
  switch (rarity) {
    case 'MYTHIC':
      return 'bg-slate-950/85 text-amber-300 border-amber-400/50';
    case 'EPIC':
      return 'bg-slate-950/85 text-violet-200 border-violet-400/50';
    case 'RARE':
      return 'bg-slate-950/85 text-cyan-300 border-cyan-400/50';
    default:
      return 'bg-slate-950/80 text-slate-100 border-white/20';
  }
}

export function getCardStatEntries(
  stats?: Record<string, unknown> | null,
  limit = 4,
): Array<{ key: string; value: string }> {
  if (!stats || typeof stats !== 'object') return [];
  return Object.entries(stats)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .slice(0, limit)
    .map(([key, value]) => ({ key, value: String(value) }));
}
