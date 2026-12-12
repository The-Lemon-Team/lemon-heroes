export type GuildRank = 'INITIATE' | 'ADEPT' | 'VETERAN' | 'MENTOR' | 'MASTER';

export interface GuildRankMeta {
  id: GuildRank;
  label: string;
  badge: string;
  level: number;
  description: string;
}

export const GUILD_RANK_ORDER: readonly GuildRank[] = [
  'INITIATE',
  'ADEPT',
  'VETERAN',
  'MENTOR',
  'MASTER',
] as const;

export const GUILD_RANK_META: Record<GuildRank, GuildRankMeta> = {
  INITIATE: {
    id: 'INITIATE',
    label: 'Начинающий',
    badge: '🌱 Начинающий',
    level: 1,
    description: 'Начальная ступень участника башни или гильдии.',
  },
  ADEPT: {
    id: 'ADEPT',
    label: 'Адепт',
    badge: '⚡ Адепт',
    level: 2,
    description: 'Активный участник башни с подтверждённым вкладом.',
  },
  VETERAN: {
    id: 'VETERAN',
    label: 'Ветеран',
    badge: '🛡️ Ветеран',
    level: 3,
    description: 'Опытный специалист направления и опора команды.',
  },
  MENTOR: {
    id: 'MENTOR',
    label: 'Наставник',
    badge: '🧭 Наставник',
    level: 4,
    description: 'Проводник знаний, ревьюер и куратор начинающих героев.',
  },
  MASTER: {
    id: 'MASTER',
    label: 'Мастер',
    badge: '👑 Мастер',
    level: 5,
    description: 'Мастер башни или гильдии (Tower / Guild Master) с правом менять звания.',
  },
};

const VALID_GUILD_RANK_SET = new Set<string>(GUILD_RANK_ORDER);

export function isValidGuildRank(value: unknown): value is GuildRank {
  return typeof value === 'string' && VALID_GUILD_RANK_SET.has(value.trim().toUpperCase());
}

export function normalizeGuildRank(
  raw: unknown,
  fallbackIsLead = false,
  defaultRank: GuildRank = 'INITIATE',
): GuildRank {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase();
    if (VALID_GUILD_RANK_SET.has(upper)) {
      return upper as GuildRank;
    }
  }
  return fallbackIsLead ? 'MASTER' : defaultRank;
}

export function getGuildRankMeta(rank: GuildRank): GuildRankMeta {
  return GUILD_RANK_META[rank] ?? GUILD_RANK_META.INITIATE;
}

export function getGuildRankLabel(rank: GuildRank): string {
  return getGuildRankMeta(rank).label;
}
