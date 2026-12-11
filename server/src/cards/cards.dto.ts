import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  ArenaTower,
  HeroCardRarity,
  HeroCardType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';

export const VALID_CARD_TYPES: HeroCardType[] = ['IDENTITY', 'SKIN', 'DECISION', 'ERA'];
export const VALID_CARD_RARITIES: HeroCardRarity[] = ['COMMON', 'RARE', 'EPIC', 'MYTHIC'];

export class CreateHeroCardDto {
  @ApiProperty({ description: 'Hero ID or handle', example: 'actor-alisa' })
  heroId!: string;

  @ApiPropertyOptional({ description: 'Optional unique slug' })
  slug?: string;

  @ApiProperty({ description: 'Card title', example: 'Алиса · Cyber Glasses Edition' })
  title!: string;

  @ApiPropertyOptional({ description: 'Subtitle or archetype tagline' })
  subtitle?: string;

  @ApiPropertyOptional({ description: 'Lore or decision guidance description' })
  description?: string;

  @ApiPropertyOptional({ enum: VALID_CARD_TYPES, default: 'SKIN' })
  cardType?: HeroCardType;

  @ApiPropertyOptional({ enum: VALID_CARD_RARITIES, default: 'RARE' })
  rarity?: HeroCardRarity;

  @ApiPropertyOptional({ description: 'Era tag (e.g. cyberpunk, classical, nature-ui)' })
  era?: string;

  @ApiPropertyOptional({ enum: ['showcase', 'support', 'counter', 'paradox', 'summary'], default: 'showcase' })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  tower?: ArenaTower;

  @ApiPropertyOptional({ description: 'Direct artwork URL' })
  artworkUrl?: string;

  @ApiPropertyOptional({ description: 'Thumbnail URL' })
  thumbnailUrl?: string;

  @ApiPropertyOptional({ description: 'Media Hub asset ID' })
  mediaAssetId?: string;

  @ApiPropertyOptional({ description: 'Base64 image data to upload to Media Hub' })
  dataBase64?: string;

  @ApiPropertyOptional()
  filename?: string;

  @ApiPropertyOptional()
  mimeType?: string;

  @ApiPropertyOptional({ description: 'Generation prompt used for this card' })
  prompt?: string;

  @ApiPropertyOptional({ description: 'Art style tag' })
  style?: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Custom card stats / attributes' })
  stats?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' })
  visibility?: 'PUBLIC' | 'PRIVATE';

  @ApiPropertyOptional({ default: false })
  isFeatured?: boolean;
}

export class UpdateHeroCardDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  subtitle?: string | null;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ enum: VALID_CARD_TYPES })
  cardType?: HeroCardType;

  @ApiPropertyOptional({ enum: VALID_CARD_RARITIES })
  rarity?: HeroCardRarity;

  @ApiPropertyOptional({ nullable: true })
  era?: string | null;

  @ApiPropertyOptional({ enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] })
  intent?: ShowcaseAssetIntent;

  @ApiPropertyOptional({ nullable: true })
  artworkUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  thumbnailUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  mediaAssetId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  prompt?: string | null;

  @ApiPropertyOptional({ nullable: true })
  style?: string | null;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional()
  stats?: Record<string, unknown>;

  @ApiPropertyOptional()
  isFeatured?: boolean;
}
