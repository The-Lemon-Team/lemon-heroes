import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  ActorSkillCategory,
  ActorSkillLevel,
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
  GuildRank,
  HeroPhraseItemDto,
  HeroSpecialization,
  HeroWorkMode,
} from '@lemon/heroes-sdk';
import {
  GUILD_RANK_ORDER,
  HERO_SPECIALIZATIONS,
  HERO_WORK_MODES,
} from '@lemon/heroes-sdk';

export const VALID_SPECIALIZATIONS: HeroSpecialization[] = [...HERO_SPECIALIZATIONS];
export const VALID_WORK_MODES: HeroWorkMode[] = [...HERO_WORK_MODES];

export const VALID_SKILL_CATEGORIES: ActorSkillCategory[] = [
  'ENGINEERING',
  'ARCHITECTURE',
  'DESIGN',
  'STRATEGY',
  'COMMUNICATION',
  'AI_OPS',
  'CRAFT',
];

export const VALID_ACCENT_COLORS: ArenaAccentColor[] = [
  'amber',
  'emerald',
  'indigo',
  'rose',
  'cyan',
  'violet',
];

export const VALID_ACTOR_CATEGORIES: ArenaActorCategory[] = ['HUMAN', 'MYTHIC', 'CYBER', 'SAGE'];
export const VALID_TOWERS: ArenaTower[] = ['FIRE', 'AIR', 'EARTH', 'WATER'];
export const VALID_GUILD_RANKS: GuildRank[] = [...GUILD_RANK_ORDER];

export class CreateHeroDto {
  @ApiPropertyOptional({ description: 'Optional custom ID (auto-generated from handle/name if omitted)' })
  id?: string;

  @ApiPropertyOptional({ description: 'Unique handle slug (e.g. cyber_alisa)' })
  handle?: string;

  @ApiProperty({ description: 'Display name of the hero', example: 'Кибер-Алиса' })
  name!: string;

  @ApiPropertyOptional({ description: 'Role or headline title', example: 'Архитектор Визуальных Потоков' })
  title?: string;

  @ApiPropertyOptional({ enum: VALID_ACTOR_CATEGORIES, default: 'CYBER' })
  category?: ArenaActorCategory;

  @ApiPropertyOptional({ description: 'Human-readable category badge' })
  categoryLabel?: string;

  @ApiPropertyOptional({ description: 'Avatar SVG key or URL', default: 'alisa' })
  avatarIcon?: string;

  @ApiPropertyOptional({ description: 'Real image avatar URL' })
  avatarImageUrl?: string | null;

  @ApiPropertyOptional({ enum: VALID_ACCENT_COLORS, default: 'violet' })
  accentColor?: ArenaAccentColor;

  @ApiPropertyOptional({ description: 'Rank badge label', default: 'Новый Герой' })
  rankLabel?: string;

  @ApiPropertyOptional({ description: 'Signature quote' })
  quote?: string;

  @ApiPropertyOptional({ description: 'Worldview / paradox philosophy' })
  paradoxPhilosophy?: string;

  @ApiPropertyOptional({ description: 'Favorite desire or mission' })
  favoriteDesire?: string;

  @ApiPropertyOptional({ type: [String] })
  affinities?: string[];

  @ApiPropertyOptional({ enum: VALID_TOWERS })
  tower?: ArenaTower;

  @ApiPropertyOptional({ enum: VALID_SPECIALIZATIONS, description: 'Primary employee specialization' })
  specialization?: HeroSpecialization;

  @ApiPropertyOptional({ type: [String], enum: VALID_SPECIALIZATIONS, description: 'Secondary specializations' })
  secondarySpecializations?: HeroSpecialization[];

  @ApiPropertyOptional({ enum: VALID_WORK_MODES, description: 'Dialogue & collaboration mode (LEAD, EXECUTOR, ADVISOR, REVIEWER)' })
  workMode?: HeroWorkMode;

  @ApiPropertyOptional()
  engineeringRole?: string;

  @ApiPropertyOptional()
  everydayRole?: string;

  @ApiPropertyOptional({ type: [String] })
  workConditions?: string[];

  @ApiPropertyOptional({ description: 'Character era tag (e.g. cyberpunk, classical)' })
  era?: string;

  @ApiPropertyOptional({ enum: VALID_GUILD_RANKS, default: 'INITIATE' })
  guildRank?: GuildRank;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ description: 'Sample voices & flexible quotes/paradoxes { support, counter, paradox, phrases }' })
  sampleVoices?: {
    support?: string;
    counter?: string;
    paradox?: string;
    phrases?: HeroPhraseItemDto[];
  };
}

export class UpdateHeroDto {
  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ enum: VALID_ACTOR_CATEGORIES })
  category?: ArenaActorCategory;

  @ApiPropertyOptional()
  categoryLabel?: string;

  @ApiPropertyOptional()
  avatarIcon?: string;

  @ApiPropertyOptional({ enum: VALID_ACCENT_COLORS })
  accentColor?: ArenaAccentColor;

  @ApiPropertyOptional()
  rankLabel?: string;

  @ApiPropertyOptional()
  quote?: string;

  @ApiPropertyOptional()
  paradoxPhilosophy?: string;

  @ApiPropertyOptional()
  favoriteDesire?: string;

  @ApiPropertyOptional({ type: [String] })
  affinities?: string[];

  @ApiPropertyOptional({ enum: VALID_TOWERS, nullable: true })
  tower?: ArenaTower | null;

  @ApiPropertyOptional({ enum: VALID_SPECIALIZATIONS, nullable: true })
  specialization?: HeroSpecialization | null;

  @ApiPropertyOptional({ type: [String], enum: VALID_SPECIALIZATIONS })
  secondarySpecializations?: HeroSpecialization[];

  @ApiPropertyOptional({ enum: VALID_WORK_MODES, nullable: true })
  workMode?: HeroWorkMode | null;

  @ApiPropertyOptional({ nullable: true })
  engineeringRole?: string | null;

  @ApiPropertyOptional({ nullable: true })
  everydayRole?: string | null;

  @ApiPropertyOptional({ type: [String] })
  workConditions?: string[];

  @ApiPropertyOptional({ nullable: true })
  era?: string | null;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'] })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ enum: VALID_GUILD_RANKS })
  guildRank?: GuildRank;

  @ApiPropertyOptional({ description: 'Optional Master comment recorded in chronology when changing guildRank' })
  rankComment?: string;

  @ApiPropertyOptional({ description: 'Waive the 40% inter-tower relocation fee (Master amnesty)' })
  waiveRelocationFee?: boolean;

  @ApiPropertyOptional({ description: 'Reason for relocating to another tower (recorded in ledger & chronology)' })
  relocationReason?: string;

  @ApiPropertyOptional({ description: 'Sample voices & flexible quotes/paradoxes { support, counter, paradox, phrases }' })
  sampleVoices?: {
    support?: string;
    counter?: string;
    paradox?: string;
    phrases?: HeroPhraseItemDto[];
  };
}

export class UpsertActorSkillDto {
  @ApiPropertyOptional({ description: 'Skill slug ID (auto-generated from name if omitted)' })
  id?: string;

  @ApiProperty({ description: 'Human-readable skill title', example: 'Реактивная архитектура и стримы' })
  name!: string;

  @ApiPropertyOptional({ enum: VALID_SKILL_CATEGORIES, default: 'ENGINEERING' })
  category?: ActorSkillCategory;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, default: 4 })
  level?: ActorSkillLevel;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ default: false })
  isPrimary?: boolean;

  @ApiPropertyOptional({ enum: ['CANONICAL', 'CUSTOM', 'AGENT'], default: 'CUSTOM' })
  source?: 'CANONICAL' | 'CUSTOM' | 'AGENT';
}

export class MatchActorsForTaskDto {
  @ApiPropertyOptional()
  task?: string;

  @ApiPropertyOptional({ type: [String] })
  requiredSkills?: string[];

  @ApiPropertyOptional({ type: [String] })
  requiredConditions?: string[];

  @ApiPropertyOptional({ type: [String], enum: VALID_SPECIALIZATIONS })
  requiredSpecializations?: HeroSpecialization[];

  @ApiPropertyOptional({ enum: VALID_WORK_MODES })
  workMode?: HeroWorkMode;

  @ApiPropertyOptional({ enum: VALID_TOWERS })
  tower?: ArenaTower;

  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 24 })
  limit?: number;
}
