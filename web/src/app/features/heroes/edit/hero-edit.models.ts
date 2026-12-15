import type {
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
  GuildRank,
  HeroCardProfileDto,
  HeroPhraseItemDto,
  HeroSpecialization,
  HeroWorkMode,
} from '@lemon/heroes-sdk';

export interface HeroEditDraft {
  name: string;
  title: string;
  guildRank: GuildRank;
  rankComment: string;
  category: ArenaActorCategory;
  categoryLabel: string;
  tower: '' | ArenaTower;
  specialization: '' | HeroSpecialization;
  secondarySpecializations: HeroSpecialization[];
  workMode: '' | HeroWorkMode;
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
  phrases: HeroPhraseItemDto[];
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
    specialization: '',
    secondarySpecializations: [],
    workMode: '',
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
    phrases: [],
    voiceSupport: '',
    voiceCounter: '',
    voiceParadox: '',
  };
}

export function heroProfileToEditDraft(hero: HeroCardProfileDto): HeroEditDraft {
  const sv = hero.sampleVoices;
  const phrases: HeroPhraseItemDto[] =
    Array.isArray(sv?.phrases) && sv.phrases.length > 0
      ? sv.phrases.map((p, idx) => ({
          id: p.id || `phrase-${idx + 1}`,
          kind: p.kind || 'paradox',
          ...(p.label ? { label: p.label } : {}),
          text: p.text || '',
        }))
      : ([
          sv?.paradox?.trim()
            ? { id: 'phrase-paradox', kind: 'paradox' as const, text: sv.paradox.trim() }
            : null,
          sv?.support?.trim()
            ? { id: 'phrase-support', kind: 'support' as const, text: sv.support.trim() }
            : null,
          sv?.counter?.trim()
            ? { id: 'phrase-counter', kind: 'counter' as const, text: sv.counter.trim() }
            : null,
        ].filter(Boolean) as HeroPhraseItemDto[]);

  return {
    name: hero.name ?? '',
    title: hero.title ?? '',
    guildRank: hero.guildRank ?? (hero.isLead ? 'MASTER' : 'INITIATE'),
    rankComment: '',
    category: hero.category ?? 'HUMAN',
    categoryLabel: hero.categoryLabel ?? '',
    tower: hero.tower ?? '',
    specialization: hero.specialization ?? '',
    secondarySpecializations: [...(hero.secondarySpecializations ?? [])],
    workMode: hero.workMode ?? '',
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
    phrases,
    voiceSupport: sv?.support ?? '',
    voiceCounter: sv?.counter ?? '',
    voiceParadox: sv?.paradox ?? '',
  };
}

export function editDraftToUpdatePayload(draft: HeroEditDraft, previousRank?: GuildRank) {
  const rankChanged = previousRank !== undefined && draft.guildRank !== previousRank;
  const rankComment = draft.rankComment.trim();
  const cleanPhrases: HeroPhraseItemDto[] = (draft.phrases ?? [])
    .map((p, idx) => ({
      id: p.id?.trim() || `phrase-${idx + 1}`,
      kind: p.kind || 'paradox',
      ...(p.label?.trim() ? { label: p.label.trim() } : {}),
      text: (p.text ?? '').trim(),
    }))
    .filter((p) => p.text.length > 0);

  const supportText =
    cleanPhrases.find((p) => p.kind === 'support')?.text ?? draft.voiceSupport.trim();
  const counterText =
    cleanPhrases.find((p) => p.kind === 'counter')?.text ?? draft.voiceCounter.trim();
  const paradoxText =
    cleanPhrases.find((p) => p.kind === 'paradox')?.text ??
    cleanPhrases[0]?.text ??
    draft.voiceParadox.trim();

  return {
    name: draft.name.trim(),
    title: draft.title.trim(),
    category: draft.category,
    categoryLabel: draft.categoryLabel.trim(),
    tower: draft.tower || null,
    specialization: draft.specialization || null,
    secondarySpecializations: draft.specialization
      ? (draft.secondarySpecializations ?? []).filter((s) => s !== draft.specialization)
      : [...(draft.secondarySpecializations ?? [])],
    workMode: draft.workMode || null,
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
      .map((s) => s.trim().replace(/^#/, ''))
      .filter(Boolean),
    workConditions: draft.workConditionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    sampleVoices: {
      support: supportText,
      counter: counterText,
      paradox: paradoxText,
      phrases: cleanPhrases,
    },
  };
}
