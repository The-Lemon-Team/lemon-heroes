import type {
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
  HeroCardProfileDto,
} from '@lemon/heroes-sdk';

export interface HeroEditDraft {
  name: string;
  title: string;
  rankLabel: string;
  category: ArenaActorCategory;
  categoryLabel: string;
  tower: '' | ArenaTower;
  era: string;
  accentColor: ArenaAccentColor;
  avatarIcon: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  isLead: boolean;
  quote: string;
  paradoxPhilosophy: string;
  favoriteDesire: string;
  engineeringRole: string;
  everydayRole: string;
  affinitiesText: string;
  workConditionsText: string;
  charisma: number;
  analytical: number;
  rebelVersus: number;
  voicePitch: number;
  voiceRate: number;
  voiceSupport: string;
  voiceCounter: string;
  voiceParadox: string;
}

export function createEmptyHeroEditDraft(): HeroEditDraft {
  return {
    name: '',
    title: '',
    rankLabel: '',
    category: 'HUMAN',
    categoryLabel: '',
    tower: '',
    era: '',
    accentColor: 'violet',
    avatarIcon: 'alexey',
    visibility: 'PUBLIC',
    isLead: false,
    quote: '',
    paradoxPhilosophy: '',
    favoriteDesire: '',
    engineeringRole: '',
    everydayRole: '',
    affinitiesText: '',
    workConditionsText: '',
    charisma: 85,
    analytical: 85,
    rebelVersus: 60,
    voicePitch: 1.0,
    voiceRate: 1.0,
    voiceSupport: '',
    voiceCounter: '',
    voiceParadox: '',
  };
}

export function heroProfileToEditDraft(hero: HeroCardProfileDto): HeroEditDraft {
  return {
    name: hero.name ?? '',
    title: hero.title ?? '',
    rankLabel: hero.rankLabel ?? '',
    category: hero.category ?? 'HUMAN',
    categoryLabel: hero.categoryLabel ?? '',
    tower: hero.tower ?? '',
    era: hero.era ?? '',
    accentColor: hero.accentColor ?? 'violet',
    avatarIcon: hero.avatarIcon ?? 'alexey',
    visibility: hero.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
    isLead: Boolean(hero.isLead),
    quote: hero.quote ?? '',
    paradoxPhilosophy: hero.paradoxPhilosophy ?? '',
    favoriteDesire: hero.favoriteDesire ?? '',
    engineeringRole: hero.engineeringRole ?? '',
    everydayRole: hero.everydayRole ?? '',
    affinitiesText: (hero.affinities ?? []).join(', '),
    workConditionsText: (hero.workConditions ?? []).join('\n'),
    charisma: Number(hero.traits?.charisma ?? 85),
    analytical: Number(hero.traits?.analytical ?? 85),
    rebelVersus: Number(hero.traits?.rebelVersus ?? 60),
    voicePitch: Number(hero.voicePitch ?? 1.0),
    voiceRate: Number(hero.voiceRate ?? 1.0),
    voiceSupport: hero.sampleVoices?.support ?? '',
    voiceCounter: hero.sampleVoices?.counter ?? '',
    voiceParadox: hero.sampleVoices?.paradox ?? '',
  };
}

export function editDraftToUpdatePayload(draft: HeroEditDraft) {
  return {
    name: draft.name.trim(),
    title: draft.title.trim(),
    rankLabel: draft.rankLabel.trim(),
    category: draft.category,
    categoryLabel: draft.categoryLabel.trim(),
    tower: draft.tower || null,
    era: draft.era.trim() || null,
    accentColor: draft.accentColor,
    avatarIcon: draft.avatarIcon.trim() || 'alexey',
    visibility: draft.visibility,
    isLead: draft.isLead,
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
    traits: {
      charisma: Math.min(100, Math.max(0, Number(draft.charisma) || 0)),
      analytical: Math.min(100, Math.max(0, Number(draft.analytical) || 0)),
      rebelVersus: Math.min(100, Math.max(0, Number(draft.rebelVersus) || 0)),
    },
    voicePitch: Math.min(2, Math.max(0.5, Number(draft.voicePitch) || 1.0)),
    voiceRate: Math.min(2, Math.max(0.5, Number(draft.voiceRate) || 1.0)),
    sampleVoices: {
      support: draft.voiceSupport.trim(),
      counter: draft.voiceCounter.trim(),
      paradox: draft.voiceParadox.trim(),
    },
  };
}
