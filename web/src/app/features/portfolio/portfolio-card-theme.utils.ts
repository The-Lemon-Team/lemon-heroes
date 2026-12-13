import type {
  ActorSkillCategory,
  ActorSkillDto,
  ActorSkillLevel,
  HeroPortfolioGalleryItemDto,
  HeroPortfolioGallerySource,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
} from '@lemon/heroes-sdk';

export interface PortfolioCardTheme {
  eyebrowLabel: string;
  accentBarClass: string;
  frameBorderClass: string;
  stageBgClass: string;
  haloClass: string;
  avatarRingClass: string;
  metricBarClass: string;
  pillOverlayClass: string;
}

export const PORTFOLIO_CARD_THEMES: Record<HeroPortfolioWorkType, PortfolioCardTheme> = {
  EXAMPLE: {
    eyebrowLabel: 'ВИЗУАЛЬНЫЙ ПРИЁМ · ПРИМЕР',
    accentBarClass: 'from-cyan-400 via-sky-500 to-indigo-500',
    frameBorderClass: 'border-cyan-500/35 dark:border-cyan-400/30',
    stageBgClass:
      'bg-gradient-to-br from-cyan-500/20 via-surface-container-low to-indigo-500/20 dark:from-cyan-500/25 dark:via-slate-900/90 dark:to-indigo-500/25',
    haloClass: 'bg-cyan-400/30 dark:bg-cyan-400/25',
    avatarRingClass: 'ring-cyan-400/50',
    metricBarClass: 'from-cyan-400 to-sky-500',
    pillOverlayClass: 'bg-slate-950/80 text-cyan-200 border-cyan-400/45',
  },
  CASE: {
    eyebrowLabel: 'РЕАЛИЗОВАННЫЙ КЕЙС',
    accentBarClass: 'from-emerald-400 via-teal-500 to-cyan-500',
    frameBorderClass: 'border-emerald-500/35 dark:border-emerald-400/30',
    stageBgClass:
      'bg-gradient-to-br from-emerald-500/20 via-surface-container-low to-teal-500/20 dark:from-emerald-500/25 dark:via-slate-900/90 dark:to-teal-500/25',
    haloClass: 'bg-emerald-400/30 dark:bg-emerald-400/25',
    avatarRingClass: 'ring-emerald-400/50',
    metricBarClass: 'from-emerald-400 to-teal-500',
    pillOverlayClass: 'bg-slate-950/80 text-emerald-200 border-emerald-400/45',
  },
  CONCEPT: {
    eyebrowLabel: 'КОНЦЕПТ · МЕТОД',
    accentBarClass: 'from-amber-400 via-orange-500 to-rose-500',
    frameBorderClass: 'border-amber-500/35 dark:border-amber-400/30',
    stageBgClass:
      'bg-gradient-to-br from-amber-500/20 via-surface-container-low to-orange-500/20 dark:from-amber-500/25 dark:via-slate-900/90 dark:to-orange-500/25',
    haloClass: 'bg-amber-400/30 dark:bg-amber-400/25',
    avatarRingClass: 'ring-amber-400/50',
    metricBarClass: 'from-amber-400 to-orange-500',
    pillOverlayClass: 'bg-slate-950/80 text-amber-200 border-amber-400/45',
  },
  SYNERGY: {
    eyebrowLabel: 'СИНЕРГИЯ НАВЫКОВ',
    accentBarClass: 'from-violet-500 via-fuchsia-500 to-cyan-400',
    frameBorderClass: 'border-violet-500/40 dark:border-violet-400/35',
    stageBgClass:
      'bg-gradient-to-br from-violet-500/25 via-surface-container-low to-fuchsia-500/20 dark:from-violet-600/30 dark:via-slate-900/90 dark:to-fuchsia-500/25',
    haloClass: 'bg-violet-500/35 dark:bg-violet-400/30',
    avatarRingClass: 'ring-violet-400/55',
    metricBarClass: 'from-violet-500 to-fuchsia-500',
    pillOverlayClass: 'bg-slate-950/80 text-violet-200 border-violet-400/50',
  },
};

export interface PortfolioMetricViewModel {
  key: string;
  label: string;
  value: string;
  percent: number | null;
}

export interface PortfolioSkillChipViewModel {
  id: string;
  name: string;
  category?: ActorSkillCategory;
  level?: ActorSkillLevel;
  isPrimary?: boolean;
  description?: string;
}

export function getPortfolioCardTheme(workType: HeroPortfolioWorkType): PortfolioCardTheme {
  return PORTFOLIO_CARD_THEMES[workType] ?? PORTFOLIO_CARD_THEMES.EXAMPLE;
}

export function formatPortfolioMetricLabel(rawKey: string): string {
  const spaced = rawKey
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!spaced) return rawKey;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function parseMetricPercent(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100) {
    return Math.round(value);
  }
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{1,3})(?:\.\d+)?\s*%$/);
  if (!match) return null;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

export function buildPortfolioMetrics(
  metrics?: Record<string, unknown> | null,
  limit = 8,
): PortfolioMetricViewModel[] {
  if (!metrics || typeof metrics !== 'object') return [];
  return Object.entries(metrics)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .slice(0, limit)
    .map(([key, value]) => ({
      key,
      label: formatPortfolioMetricLabel(key),
      value: String(value).trim(),
      percent: parseMetricPercent(value),
    }));
}

export function resolvePortfolioSkills(
  skillIds: string[],
  skillLookup: Record<string, ActorSkillDto>,
): PortfolioSkillChipViewModel[] {
  return skillIds.map((id) => {
    const match = skillLookup[id];
    if (!match) {
      return { id, name: id };
    }
    return {
      id: match.id,
      name: match.name,
      category: match.category,
      level: match.level,
      isPrimary: match.isPrimary,
      description: match.description,
    };
  });
}

export function resolvePortfolioGallery(item: HeroPortfolioItemDto | null): HeroPortfolioGalleryItemDto[] {
  if (!item) return [];
  const raw = Array.isArray(item.gallery) ? item.gallery.filter((g) => Boolean(g?.url?.trim())) : [];
  if (raw.length > 0) {
    const mainIdx = raw.findIndex((g) => g.isMain);
    const resolvedMainIdx = mainIdx >= 0 ? mainIdx : 0;
    return raw.map((g, idx) => ({
      ...g,
      thumbnailUrl: g.thumbnailUrl || g.url,
      isMain: idx === resolvedMainIdx,
    }));
  }
  const cover = item.coverUrl?.trim() || item.thumbnailUrl?.trim();
  if (!cover) return [];
  return [
    {
      id: `cover-${item.id}`,
      url: cover,
      thumbnailUrl: item.thumbnailUrl?.trim() || cover,
      mediaAssetId: item.mediaAssetId ?? null,
      showcaseAssetId: item.assetIds?.[0] ?? null,
      source: item.assetIds?.length ? 'SHOWCASE_ASSET' : item.mediaAssetId ? 'MEDIA_HUB' : 'URL',
      title: item.title,
      caption: null,
      isMain: true,
    },
  ];
}

export function getGallerySourceLabel(source?: HeroPortfolioGallerySource | null): string {
  switch (source) {
    case 'SHOWCASE_ASSET':
      return 'Ассет героя';
    case 'MEDIA_HUB':
      return 'Media Hub';
    default:
      return 'Ссылка';
  }
}
