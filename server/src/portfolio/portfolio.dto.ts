import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { HeroPortfolioGalleryItemDto, HeroPortfolioWorkType } from '@lemon/heroes-sdk';

export const VALID_PORTFOLIO_WORK_TYPES: HeroPortfolioWorkType[] = [
  'EXAMPLE',
  'CASE',
  'CONCEPT',
  'SYNERGY',
];

export class CreatePortfolioItemDto {
  @ApiProperty({ description: 'Hero ID or handle', example: 'actor-yunosha' })
  heroId!: string;

  @ApiPropertyOptional({ description: 'Optional unique slug' })
  slug?: string;

  @ApiProperty({ description: 'Work / portfolio case title', example: 'Композиция · Колоссальная голова' })
  title!: string;

  @ApiPropertyOptional({ description: 'Short subtitle or framing note' })
  subtitle?: string;

  @ApiPropertyOptional({ description: 'Detailed description of the work, technique, or outcome' })
  description?: string;

  @ApiPropertyOptional({ enum: VALID_PORTFOLIO_WORK_TYPES, default: 'EXAMPLE' })
  workType?: HeroPortfolioWorkType;

  @ApiProperty({
    description: 'One or more skill IDs from the hero skills list demonstrated in this work',
    type: [String],
    example: ['visual-composition-alchemy', 'thematic-post-alchemy'],
  })
  skillIds!: string[];

  @ApiPropertyOptional({
    description: 'Showcase asset IDs linked to this portfolio work',
    type: [String],
  })
  assetIds?: string[];

  @ApiPropertyOptional({
    description: 'Gallery images (from Showcase Assets, Media Hub uploads, or URLs) with optional isMain cover marker',
    type: [Object],
  })
  gallery?: HeroPortfolioGalleryItemDto[];

  @ApiPropertyOptional({ description: 'Cover image URL (e.g. from Media Hub or Showcase asset)' })
  coverUrl?: string;

  @ApiPropertyOptional({ description: 'Thumbnail URL' })
  thumbnailUrl?: string;

  @ApiPropertyOptional({ description: 'Linked Media Hub asset ID' })
  mediaAssetId?: string;

  @ApiPropertyOptional({ description: 'Optional base64 image payload to upload to Media Hub' })
  dataBase64?: string;

  @ApiPropertyOptional({ description: 'Filename for dataBase64 upload' })
  filename?: string;

  @ApiPropertyOptional({ description: 'MIME type for dataBase64 upload' })
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Optional era / aesthetic tag', example: 'composition-craft' })
  era?: string;

  @ApiPropertyOptional({ description: 'Visual / technical style label' })
  style?: string;

  @ApiPropertyOptional({ description: 'Prompt or recipe used to create the work' })
  prompt?: string;

  @ApiPropertyOptional({ description: 'Optional external result link or board URL' })
  resultUrl?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Optional key-value metrics/highlights', type: Object })
  metrics?: Record<string, unknown>;

  @ApiPropertyOptional({ default: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ default: 0 })
  sortOrder?: number;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export class UpdatePortfolioItemDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  subtitle?: string | null;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ enum: VALID_PORTFOLIO_WORK_TYPES })
  workType?: HeroPortfolioWorkType;

  @ApiPropertyOptional({ type: [String] })
  skillIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  assetIds?: string[];

  @ApiPropertyOptional({
    description: 'Updated gallery images array (one may have isMain: true to set the main card cover)',
    type: [Object],
  })
  gallery?: HeroPortfolioGalleryItemDto[];

  @ApiPropertyOptional({ nullable: true })
  coverUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  thumbnailUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  mediaAssetId?: string | null;

  @ApiPropertyOptional()
  dataBase64?: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;

  @ApiPropertyOptional({ nullable: true })
  era?: string | null;

  @ApiPropertyOptional({ nullable: true })
  style?: string | null;

  @ApiPropertyOptional({ nullable: true })
  prompt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  resultUrl?: string | null;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ type: Object })
  metrics?: Record<string, unknown>;

  @ApiPropertyOptional()
  isFeatured?: boolean;

  @ApiPropertyOptional()
  sortOrder?: number;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'] })
  visibility?: 'PUBLIC' | 'PRIVATE';
}
