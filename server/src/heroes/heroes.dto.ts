import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  ActorSkillCategory,
  ActorSkillLevel,
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
} from '@lemon/heroes-sdk';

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

  @ApiPropertyOptional()
  engineeringRole?: string;

  @ApiPropertyOptional()
  everydayRole?: string;

  @ApiPropertyOptional({ type: [String] })
  workConditions?: string[];

  @ApiPropertyOptional({ description: 'Character era tag (e.g. cyberpunk, classical)' })
  era?: string;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ description: 'Trait scores { charisma, analytical, rebelVersus }' })
  traits?: { charisma?: number; analytical?: number; rebelVersus?: number };

  @ApiPropertyOptional({ description: 'Sample voices { support, counter, paradox }' })
  sampleVoices?: { support?: string; counter?: string; paradox?: string };

  @ApiPropertyOptional({ default: 1.0 })
  voicePitch?: number;

  @ApiPropertyOptional({ default: 1.0 })
  voiceRate?: number;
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

  @ApiPropertyOptional()
  isLead?: boolean;

  @ApiPropertyOptional()
  traits?: { charisma?: number; analytical?: number; rebelVersus?: number };

  @ApiPropertyOptional()
  sampleVoices?: { support?: string; counter?: string; paradox?: string };

  @ApiPropertyOptional()
  voicePitch?: number;

  @ApiPropertyOptional()
  voiceRate?: number;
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

  @ApiPropertyOptional({ enum: VALID_TOWERS })
  tower?: ArenaTower;

  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 24 })
  limit?: number;
}
