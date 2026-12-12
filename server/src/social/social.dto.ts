import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  HeroFeedEventKind,
  HeroMediaAttachmentDto,
  HeroRelationType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';

export const VALID_RELATION_TYPES: HeroRelationType[] = ['FOLLOW', 'ALLY', 'RIVAL', 'MENTOR'];
export const VALID_POST_TYPES = ['thought', 'action', 'proposal', 'dialogue'] as const;
export const VALID_INTENTS: ShowcaseAssetIntent[] = [
  'showcase',
  'support',
  'counter',
  'paradox',
  'summary',
];

export class CreateHeroPostDto {
  @ApiProperty({ description: 'Author hero ID or handle', example: 'actor-alisa' })
  heroId!: string;

  @ApiPropertyOptional({ description: 'Optional co-author hero ID or handle' })
  coHeroId?: string;

  @ApiPropertyOptional({ description: 'Parent post ID when creating a threaded reply' })
  parentPostId?: string;

  @ApiPropertyOptional({ enum: ['thought', 'action', 'proposal', 'dialogue'], default: 'thought' })
  postType?: 'thought' | 'action' | 'proposal' | 'dialogue';

  @ApiPropertyOptional({ enum: VALID_INTENTS, default: 'showcase' })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ description: 'Optional post headline' })
  title?: string;

  @ApiProperty({ description: 'Post text / markdown' })
  text!: string;

  @ApiPropertyOptional({ default: '✨' })
  moodEmoji?: string;

  @ApiPropertyOptional({ description: 'Development vector tag (e.g. wet-clouds-ui)' })
  vectorTag?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Media Hub asset IDs to attach', type: [String] })
  mediaAssetIds?: string[];

  @ApiPropertyOptional({ description: 'Pre-resolved media attachments (images/audio/video)', type: [Object] })
  mediaAttachments?: HeroMediaAttachmentDto[];

  @ApiPropertyOptional({ description: 'Optional feed event kind override' })
  eventKind?: HeroFeedEventKind;

  @ApiPropertyOptional({ description: 'Optional Lore HeroCard ID to embed in post' })
  cardId?: string;

  @ApiPropertyOptional({ description: 'Optional Portfolio work ID to embed in post' })
  portfolioItemId?: string;

  @ApiPropertyOptional({ default: false })
  isPinned?: boolean;

  @ApiPropertyOptional({ description: 'Optional checklist synced to Seasons todoList', type: [Object] })
  todoList?: Array<{ id?: string; title: string; completed?: boolean; priority?: 'LOW' | 'MEDIUM' | 'HIGH' }>;
}

export class UpdateHeroPostDto {
  @ApiPropertyOptional({ description: 'Pin or unpin post on hero showcase / top of feed' })
  isPinned?: boolean;
}

export class ReactHeroPostDto {
  @ApiProperty({ description: 'Hero ID or handle reacting to the post', example: 'actor-ansy' })
  reactorHeroId!: string;

  @ApiPropertyOptional({ default: '❤️' })
  emoji?: string;
}

export class CreateHeroRelationDto {
  @ApiProperty({ description: 'Target hero ID or handle', example: 'actor-ansy' })
  targetHeroId!: string;

  @ApiPropertyOptional({ enum: VALID_RELATION_TYPES, default: 'FOLLOW' })
  relationType?: HeroRelationType;

  @ApiPropertyOptional({ description: 'Optional lore / alliance note' })
  note?: string;
}
