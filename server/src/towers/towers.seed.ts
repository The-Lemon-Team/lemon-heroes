import type { TowerElement } from '@lemon/heroes-sdk';

export interface TowerAchievementSeed {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  badgeIcon: string;
  towerElement: TowerElement;
  awardedByName: string;
  recipientHeroIds: string[];
  noteRef: string | null;
  createdAt: string;
}

function svgBadgeDataUrl(bgA: string, bgB: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgA}"/><stop offset="100%" stop-color="${bgB}"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><circle cx="64" cy="64" r="46" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="3"/><text x="64" y="76" text-anchor="middle" font-size="44" font-family="Segoe UI Emoji, sans-serif">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * First achievements migrated from `lemon-economy.space_achievements`
 * (3 rows as of 2026-12-04). Recipients are canonical hero ids from
 * `ACTORS_SEED`; the seed links them only when the hero row already exists.
 */
export const TOWER_ACHIEVEMENTS_SEED: TowerAchievementSeed[] = [
  {
    id: 'ach-visual-universe-discoverers',
    title: 'Открыватели визуальной вселенной lemon-universe',
    description:
      'Персональное достижение за запуск визуальной вселенной lemon-universe, живых образов героев, природы, уютных интерфейсов и вдохновения сезона.',
    imageUrl: svgBadgeDataUrl('#10b981', '#0ea5e9', '🌌'),
    badgeIcon: '🌌',
    towerElement: 'EARTH',
    awardedByName: 'ThinkPad Hero',
    recipientHeroIds: ['actor-yunosha', 'actor-alisa'],
    noteRef: null,
    createdAt: '2026-11-29T12:00:00.000Z',
  },
  {
    id: 'ach-timelines-creators',
    title: 'Участие в создании Timelines!',
    description:
      'За разработку бордов TimeLines, перекрёстных ссылок, приватности, токенов и живой хроники всех башен и кодинг-сессий.',
    imageUrl: svgBadgeDataUrl('#6366f1', '#22d3ee', '🧭'),
    badgeIcon: '🧭',
    towerElement: 'WATER',
    awardedByName: 'ThinkPad Hero',
    recipientHeroIds: ['actor-berkhoven', 'actor-starleader', 'actor-antigravity-agent'],
    noteRef: null,
    createdAt: '2026-11-29T12:05:00.000Z',
  },
  {
    id: 'ach-main-chat-builders',
    title: 'Разработка главного чата!',
    description:
      'За архитектуру и реализацию реактивной коммуникации, консилиума персонажей, потоков и быстрого отклика в главном чате экосистемы.',
    imageUrl: svgBadgeDataUrl('#f97316', '#e11d48', '💬'),
    badgeIcon: '💬',
    towerElement: 'FIRE',
    awardedByName: 'ThinkPad Hero',
    recipientHeroIds: ['actor-akin', 'actor-hades', 'actor-poseidon'],
    noteRef: null,
    createdAt: '2026-11-29T12:10:00.000Z',
  },
];
