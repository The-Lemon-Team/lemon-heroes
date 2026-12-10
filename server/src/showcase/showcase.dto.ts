import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ShowcaseAssetIntent, ShowcaseAssetSlot } from '@lemon/heroes-sdk';

export class CreateShowcaseAssetDto {
  @ApiPropertyOptional({ description: 'Existing Media Hub asset ID' })
  mediaAssetId?: string;

  @ApiPropertyOptional({
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
    default: 'GALLERY',
  })
  slot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
    default: 'showcase',
  })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional()
  vectorTag?: string;

  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional()
  caption?: string;

  @ApiPropertyOptional()
  url?: string;

  @ApiPropertyOptional()
  thumbnailUrl?: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;

  @ApiPropertyOptional()
  dataBase64?: string;

  @ApiPropertyOptional()
  sourceAssetId?: string;

  @ApiPropertyOptional()
  style?: string;

  @ApiPropertyOptional()
  prompt?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ default: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ default: 0 })
  sortOrder?: number;
}

export class CreateShowcaseAssetsBatchDto {
  @ApiProperty({ type: [CreateShowcaseAssetDto] })
  items!: CreateShowcaseAssetDto[];

  @ApiPropertyOptional({
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
  })
  defaultSlot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
  })
  defaultIntent?: ShowcaseAssetIntent;

  @ApiPropertyOptional()
  defaultVectorTag?: string;

  @ApiPropertyOptional()
  defaultCaption?: string;

  @ApiPropertyOptional()
  defaultPrompt?: string;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'] })
  defaultVisibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional()
  defaultIsFeatured?: boolean;
}

export class UpdateShowcaseAssetDto {
  @ApiPropertyOptional({
    enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
  })
  slot?: ShowcaseAssetSlot;

  @ApiPropertyOptional({
    enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
  })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ nullable: true })
  vectorTag?: string | null;

  @ApiPropertyOptional({ nullable: true })
  title?: string | null;

  @ApiPropertyOptional({ nullable: true })
  caption?: string | null;

  @ApiPropertyOptional({ nullable: true })
  prompt?: string | null;

  @ApiPropertyOptional()
  isFeatured?: boolean;

  @ApiPropertyOptional()
  sortOrder?: number;
}

export class CharacterViewTodoDto {
  @ApiPropertyOptional()
  id?: string;

  @ApiProperty()
  title!: string;

  @ApiPropertyOptional({ default: false })
  completed?: boolean;

  @ApiPropertyOptional({ enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' })
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
}

export class CreateCharacterViewNoteDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiProperty()
  text!: string;

  @ApiPropertyOptional({ enum: ['thought', 'action', 'proposal'], default: 'thought' })
  type?: 'thought' | 'action' | 'proposal';

  @ApiPropertyOptional({ default: '✨' })
  moodEmoji?: string;

  @ApiPropertyOptional()
  vectorTag?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ type: [String] })
  mediaAssetIds?: string[];

  @ApiPropertyOptional({ type: [CharacterViewTodoDto] })
  todoList?: CharacterViewTodoDto[];

  @ApiPropertyOptional({ default: true })
  pinToHero?: boolean;
}

export class SetCharacterAvatarDto {
  @ApiPropertyOptional()
  url?: string;

  @ApiPropertyOptional()
  dataBase64?: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;

  @ApiPropertyOptional()
  showcaseAssetId?: string;
}
