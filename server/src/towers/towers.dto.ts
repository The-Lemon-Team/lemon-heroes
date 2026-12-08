import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const TOWER_ELEMENTS = ['GENESIS', 'FIRE', 'AIR', 'EARTH', 'WATER'] as const;
export const ACHIEVEMENT_RARITIES = ['COMMON', 'RARE', 'EPIC', 'MYTHIC'] as const;
export const ASSET_KINDS = ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT'] as const;

export class AwardTowerAchievementDto {
  @ApiProperty({ description: 'Achievement title' })
  title!: string;

  @ApiProperty({ description: 'What the achievement was awarded for' })
  description!: string;

  @ApiPropertyOptional({ description: 'Badge image URL (data URL or media hub URL)' })
  imageUrl?: string;

  @ApiPropertyOptional({ description: 'Emoji badge icon', example: '🏆' })
  badgeIcon?: string;

  @ApiPropertyOptional({ enum: ACHIEVEMENT_RARITIES, default: 'COMMON' })
  rarity?: (typeof ACHIEVEMENT_RARITIES)[number];

  @ApiPropertyOptional({ enum: TOWER_ELEMENTS, description: 'Tower the achievement belongs to' })
  towerElement?: (typeof TOWER_ELEMENTS)[number];

  @ApiPropertyOptional({ description: 'Actor id of the awarding hero' })
  awardedByActorId?: string;

  @ApiPropertyOptional({ description: 'Display name of the awarding hero', default: 'ThinkPad Hero' })
  awardedByName?: string;

  @ApiPropertyOptional({ description: 'Optional TimeLines note reference' })
  noteRef?: string;

  @ApiProperty({ type: [String], description: 'Hero ids receiving the achievement' })
  recipientHeroIds!: string[];

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';
}

export class AttachTowerAssetDto {
  @ApiProperty()
  title!: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiPropertyOptional({ enum: ASSET_KINDS, default: 'IMAGE' })
  kind?: (typeof ASSET_KINDS)[number];

  @ApiProperty({ description: 'Public media URL' })
  url!: string;

  @ApiPropertyOptional()
  thumbnailUrl?: string;

  @ApiPropertyOptional()
  mediaAssetId?: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Author hero id' })
  actorId?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ default: false })
  isFeatured?: boolean;

  @ApiPropertyOptional({ default: 0 })
  sortOrder?: number;
}
