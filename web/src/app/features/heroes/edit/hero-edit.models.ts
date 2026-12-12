import type {
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
  GuildRank,
  HeroCardProfileDto,
} from '@lemon/heroes-sdk';

export interface HeroEditDraft {
  name: string;
  title: string;
  guildRank: GuildRank;
  rankComment: string;
  category: ArenaActorCategory;
  categoryLabel: string;
  tower: '' | ArenaTower;
  era: string;
  accentColor: ArenaAccentColor;
  avatarIcon: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  quote: string;
  paradoxPhilosophy: string;
  favoriteDesire: string;
  engineeringRole: string;
  everydayRole: string;
  affinitiesText: string;
  workConditionsText: string;
  voiceSupport: string;
  voiceCounter: string;
  voiceParadox: string;
}

export function createEmptyHeroEditDraft(): HeroEditDraft {
  return {
    name: '',
    title: '',
    guildRank: 'INITIATE',
    rankComment: '',
    category: 'HUMAN',
    categoryLabel: '',
    tower: '',
    era: '',
    accentColor: 'violet',
    avatarIcon: 'alexey',
    visibility: 'PUBLIC',
    quote: '',
    paradoxPhilosophy: '',
    favoriteDesire: '',
    engineeringRole: '',
    everydayRole: '',
    affinitiesText: '',
    workConditionsText: '',
    voiceSupport: '',
    voiceCounter: '',
    voiceParadox: '',
  };
}

export function heroProfileToEditDraft(hero: HeroCardProfileDto): HeroEditDraft {
  return {
    name: hero.name ?? '',
    title: hero.title ?? '',
    guildRank: hero.guildRank ?? (hero.isLead ? 'MASTER' : 'INITIATE'),
    rankComment: '',
    category: hero.category ?? 'HUMAN',
    categoryLabel: hero.categoryLabel ?? '',
    tower: hero.tower ?? '',
    era: hero.era ?? '',
    accentColor: hero.accentColor ?? 'violet',
    avatarIcon: hero.avatarIcon ?? 'alexey',
    visibility: hero.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
    quote: hero.quote ?? '',
    paradoxPhilosophy: hero.paradoxPhilosophy ?? '',
    favoriteDesire: hero.favoriteDesire ?? '',
    engineeringRole: hero.engineeringRole ?? '',
    everydayRole: hero.everydayRole ?? '',
    affinitiesText: (hero.affinities ?? []).join(', '),
    workConditionsText: (hero.workConditions ?? []).join('\n'),
    voiceSupport: hero.sampleVoices?.support ?? '',
    voiceCounter: hero.sampleVoices?.counter ?? '',
    voiceParadox: hero.sampleVoices?.paradox ?? '',
  };
}

export function editDraftToUpdatePayload(draft: HeroEditDraft, previousRank?: GuildRank) {
  const rankChanged = previousRank !== undefined && draft.guildRank !== previousRank;
  const rankComment = draft.rankComment.trim();
  return {
    name: draft.name.trim(),
    title: draft.title.trim(),
    category: draft.category,
    categoryLabel: draft.categoryLabel.trim(),
    tower: draft.tower || null,
    era: draft.era.trim() || null,
    accentColor: draft.accentColor,
    avatarIcon: draft.avatarIcon.trim() || 'alexey',
    visibility: draft.visibility,
    ...(rankChanged || previousRank === undefined ? { guildRank: draft.guildRank } : {}),
    ...(rankChanged && rankComment ? { rankComment } : {}),
    quote: draft.quote.trim(),
    paradoxPhilosophy: draft.paradoxPhilosophy.trim(),
    favoriteDesire: draft.favoriteDesire.trim(),
    engineeringRole: draft.engineeringRole.trim() || null,
    everydayRole: draft.everydayRole.trim() || null,
    affinities: draft.affinitiesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    workConditions: draft.workConditionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    sampleVoices: {
      support: draft.voiceSupport.trim(),
      counter: draft.voiceCounter.trim(),
      paradox: draft.voiceParadox.trim(),
    },
  };
}
