import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import type {
  ArenaTower,
  CollectibleHeroCardDto,
  HeroCardRarity,
  HeroCardType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import { HeroCallerContext, HeroesService } from '../heroes/heroes.service';
import { MediaSeasonsService } from '../media/media-seasons.service';
import {
  CreateHeroCardDto,
  UpdateHeroCardDto,
  VALID_CARD_RARITIES,
  VALID_CARD_TYPES,
} from './cards.dto';

const VALID_TYPE_SET = new Set<string>(VALID_CARD_TYPES);
const VALID_RARITY_SET = new Set<string>(VALID_CARD_RARITIES);

export interface ListCardsQuery {
  heroId?: string;
  cardType?: string;
  rarity?: string;
  tower?: string;
  era?: string;
  search?: string;
}

const STARTER_CARDS_SEED: Omit<CollectibleHeroCardDto, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'card-easy-cyberpunk-warrior',
    heroId: 'actor-easy',
    slug: 'easy-cyberpunk-lemon-warrior',
    title: 'Easy · LEMON WARRIOR',
    subtitle: 'Хроника эпохи Киберпанк · Неоновый мост Башни Воздуха',
    description:
      'В эпоху перегруженных протоколов и тяжёлых монолитов Easy вышел на неоновый мост с AR-очками и силовым протезом-экзорукой. Его правило эпохи: сложная система ломается под собственным весом, пока не разобрать её на чистые контракты и типы. Один точный рефакторинг в тумане Киберпанка спас сразу три ветки релиза.',
    cardType: 'ERA',
    rarity: 'MYTHIC',
    era: 'cyberpunk',
    intent: 'showcase',
    tower: 'AIR',
    artworkUrl: '/api/media/5a4fdf0f-61ea-41ec-9640-ba9f6327559d/file/full',
    thumbnailUrl: '/api/media/5a4fdf0f-61ea-41ec-9640-ba9f6327559d/file/thumb',
    mediaAssetId: '5a4fdf0f-61ea-41ec-9640-ba9f6327559d',
    prompt: null,
    style: 'cyberpunk-operative',
    tags: ['lore', 'easy', 'cyberpunk', 'lemon-warrior', 'air'],
    stats: { era: 'Киберпанк', chapter: 'I · Неоновый мост' },
    visibility: 'PUBLIC',
    createdByProfileId: null,
  },
  {
    id: 'card-okatsiya-neon-guardian',
    heroId: 'actor-okatsiya',
    slug: 'okatsiya-neon-rooftops-guardian',
    title: 'Окация · Страж Неоновых Крыш',
    subtitle: 'Хроника эпохи Киберпанк · Кромка тумана над городом',
    description:
      'С самого края бетонного уступа в ночном тумане Окация видит весь неоновый город целиком — трассы, сигналы башен и скрытые разломы до того, как они дойдут до улиц. Эта глава лора фиксирует момент, когда Башня Воздуха получила своего ночного наблюдателя высоты.',
    cardType: 'ERA',
    rarity: 'EPIC',
    era: 'cyberpunk',
    intent: 'showcase',
    tower: 'AIR',
    artworkUrl: '/api/media/1b4fbd8b-c2bb-4fdc-86f3-fbb20aaa4d2e/file/full',
    thumbnailUrl: '/api/media/1b4fbd8b-c2bb-4fdc-86f3-fbb20aaa4d2e/file/thumb',
    mediaAssetId: '1b4fbd8b-c2bb-4fdc-86f3-fbb20aaa4d2e',
    prompt: null,
    style: 'cyberpunk-rooftops',
    tags: ['lore', 'okatsiya', 'cyberpunk', 'neon-rooftops', 'air'],
    stats: { era: 'Киберпанк', chapter: 'II · Высота и туман' },
    visibility: 'PUBLIC',
    createdByProfileId: null,
  },
  {
    id: 'card-billionaire-cyberpunk-jackpot',
    heroId: 'actor-billionaire',
    slug: 'billionaire-cyberpunk-jackpot-legend',
    title: 'Миллиардер · Как сорвать большой куш в мире Киберпанка',
    subtitle: 'Мифическая история · Путь от скромной футболки до главного контракта эпохи',
    description:
      'Пока мегакорпорации жгли бюджеты на голографический пафос и показные небоскрёбы, Миллиардер сидел в потёртом кресле в простой чёрной футболке и считал реальный денежный поток. Шаг 1: он скупил недооценённые энергетические слоты между Башнями за копейки в момент паники. Шаг 2: вместо рискованных ставок выстроил двойной учёт и автоматический эскроу на каждый микро-контракт. Шаг 3: когда неоновый рынок перегрелся и рухнул, ликвидность оказалась только у него — один хладнокровный раунд принёс легендарный куш и закрепил золотое правило эпохи: в мире шума побеждает тот, кто считает маржу в тишине.',
    cardType: 'DECISION',
    rarity: 'MYTHIC',
    era: 'cyberpunk',
    intent: 'paradox',
    tower: 'EARTH',
    artworkUrl: '/api/media/4d51272a-9167-440a-8620-8a0bc06ca927/file/full',
    thumbnailUrl: '/api/media/4d51272a-9167-440a-8620-8a0bc06ca927/file/thumb',
    mediaAssetId: '4d51272a-9167-440a-8620-8a0bc06ca927',
    prompt: 'prompts/hero-cards/actor-billionaire.md',
    style: 'stealth-wealth-legend',
    tags: ['lore', 'mythic', 'billionaire', 'cyberpunk', 'jackpot', 'roi'],
    stats: { era: 'Киберпанк', outcome: 'Большой куш', rule: 'Считай маржу в тишине' },
    visibility: 'PUBLIC',
    createdByProfileId: null,
  },
];

@Injectable()
export class CardsService implements OnModuleInit {
  private readonly logger = new Logger(CardsService.name);
  private readonly memoryCards = new Map<string, CollectibleHeroCardDto>();

  constructor(
    private readonly db: DatabaseService,
    private readonly heroesService: HeroesService,
    private readonly mediaSeasons: MediaSeasonsService,
    @Optional() private readonly bus?: HeroesBusService,
  ) {
    const now = new Date().toISOString();
    for (const seed of STARTER_CARDS_SEED) {
      this.memoryCards.set(seed.id, { ...seed, createdAt: now, updatedAt: now });
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.db.ensureSchema();
      await this.runLoreCardsMigrationOnce();
      await this.seedStarterCards();
    } catch (err) {
      this.logger.warn(
        `Hero cards seed skipped (DB offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  /**
   * One-time idempotent migration:
   * - Preserves former SKIN/ERA artworks in hero_showcase_assets (slot = SKIN_ERA).
   * - Remaps post embeds that pointed to migrated portfolio works.
   * - Cleans legacy non-lore cards so hero_cards becomes pure Lore Cards (Easy, Okatsiya, Billionaire).
   */
  private async runLoreCardsMigrationOnce(): Promise<void> {
    const migrationKey = 'v1_skills_portfolio_lore_split';
    const check = await this.db.query<{ key: string }>(
      `SELECT key FROM heroes_meta_migrations WHERE key = $1`,
      [migrationKey],
    );
    if (check.rows.length > 0) return;

    try {
      // 1. Ensure any former SKIN/ERA card artwork exists in hero_showcase_assets (slot = SKIN_ERA)
      const { rows: oldCards } = await this.db.query<any>(`
        SELECT
          id, hero_id AS "heroId", title, description, card_type::text AS "cardType",
          era, intent, artwork_url AS "artworkUrl", thumbnail_url AS "thumbnailUrl",
          media_asset_id AS "mediaAssetId", prompt, style, tags
        FROM hero_cards
      `);

      for (const old of oldCards) {
        if ((old.cardType === 'SKIN' || old.cardType === 'ERA') && old.artworkUrl) {
          if (old.mediaAssetId) {
            await this.db.query(
              `
                UPDATE hero_showcase_assets
                SET slot = 'SKIN_ERA'
                WHERE hero_id = $1 AND media_asset_id = $2 AND slot IN ('GALLERY', 'DECISION_CARD')
              `,
              [old.heroId, old.mediaAssetId],
            );
          } else {
            const assetId = `asset-migrated-${old.id}`;
            await this.db.query(
              `
                INSERT INTO hero_showcase_assets (
                  id, hero_id, media_asset_id, slot, intent, title, caption,
                  url, thumbnail_url, style, prompt, tags, visibility, sort_order
                )
                SELECT $1, $2, NULL, 'SKIN_ERA', $3, $4, $5, $6, $7, $8, $9, $10, 'PUBLIC', 10
                WHERE EXISTS (SELECT 1 FROM heroes WHERE id = $2)
                ON CONFLICT (id) DO NOTHING
              `,
              [
                assetId,
                old.heroId,
                old.intent || 'showcase',
                old.title,
                old.description,
                old.artworkUrl,
                old.thumbnailUrl || old.artworkUrl,
                old.style,
                old.prompt,
                Array.isArray(old.tags) ? old.tags : [],
              ],
            );
          }
        }
      }

      // 2. Remap post references from legacy cards to new portfolio works
      const cardToPortfolio: Array<[string, string]> = [
        ['card-yunosha-vibe-spark', 'portfolio-yunosha-vibe-spark'],
        ['card-yunosha-thematic-posts', 'portfolio-yunosha-thematic-posts'],
        ['card-yunosha-comp-colossal-head', 'portfolio-yunosha-comp-colossal-head'],
        ['card-yunosha-comp-character', 'portfolio-yunosha-comp-character'],
        ['card-yunosha-comp-city', 'portfolio-yunosha-comp-city'],
        ['card-yunosha-comp-market', 'portfolio-yunosha-comp-market'],
        ['card-alisa-cyber-glasses', 'portfolio-alisa-wet-clouds-ui'],
        ['card-ansy-cyber-city', 'portfolio-ansy-cyber-city-cases'],
        ['card-professor-four-towers', 'portfolio-professor-four-towers'],
        ['card-lemon-coder-reactive-stream', 'portfolio-lemon-coder-reactive-stream'],
      ];
      for (const [oldCardId, portfolioId] of cardToPortfolio) {
        await this.db.query(
          `
            UPDATE hero_posts
            SET portfolio_item_id = COALESCE(portfolio_item_id, $2),
                card_id = NULL
            WHERE card_id = $1
          `,
          [oldCardId, portfolioId],
        );
      }

      // 3. Remove legacy non-lore cards so Lore Cards start clean with Easy, Okatsiya & Billionaire
      const keepIds = STARTER_CARDS_SEED.map((c) => c.id);
      await this.db.query(
        `DELETE FROM hero_cards WHERE NOT (id = ANY($1::text[]))`,
        [keepIds],
      );

      await this.db.query(
        `INSERT INTO heroes_meta_migrations (key) VALUES ($1) ON CONFLICT (key) DO NOTHING`,
        [migrationKey],
      );
    } catch (err) {
      this.logger.warn(`Lore cards migration skipped: ${String(err)}`);
    }
  }

  private async seedStarterCards(): Promise<void> {
    for (const c of STARTER_CARDS_SEED) {
      await this.db.query(
        `
          INSERT INTO hero_cards (
            id, hero_id, slug, title, subtitle, description,
            card_type, rarity, era, intent, tower,
            artwork_url, thumbnail_url, media_asset_id, prompt, style,
            tags, stats, visibility
          )
          SELECT
            $1, $2, $3, $4, $5, $6,
            $7::"HeroCardType", $8::"HeroCardRarity", $9, $10, $11,
            $12, $13, $14, $15, $16,
            $17, $18::jsonb, $19
          WHERE EXISTS (SELECT 1 FROM heroes WHERE id = $2)
          ON CONFLICT (id) DO UPDATE SET
            artwork_url = COALESCE(hero_cards.artwork_url, EXCLUDED.artwork_url),
            thumbnail_url = COALESCE(hero_cards.thumbnail_url, EXCLUDED.thumbnail_url),
            media_asset_id = COALESCE(hero_cards.media_asset_id, EXCLUDED.media_asset_id)
        `,
        [
          c.id,
          c.heroId,
          c.slug,
          c.title,
          c.subtitle,
          c.description,
          c.cardType,
          c.rarity,
          c.era,
          c.intent,
          c.tower,
          c.artworkUrl,
          c.thumbnailUrl,
          c.mediaAssetId,
          c.prompt,
          c.style,
          c.tags,
          JSON.stringify(c.stats ?? {}),
          c.visibility,
        ],
      );
    }
  }

  private mapRow(row: any): CollectibleHeroCardDto {
    return {
      id: row.id,
      heroId: row.heroId,
      heroName: row.heroName ?? undefined,
      heroAvatarIcon: row.heroAvatarIcon ?? undefined,
      heroAvatarImageUrl: row.heroAvatarImageUrl ?? null,
      heroAccentColor: row.heroAccentColor ?? undefined,
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle ?? null,
      description: row.description ?? null,
      cardType: (row.cardType || 'IDENTITY') as HeroCardType,
      rarity: (row.rarity || 'COMMON') as HeroCardRarity,
      era: row.era ?? null,
      intent: (row.intent || 'showcase') as ShowcaseAssetIntent,
      tower: (row.tower ?? null) as ArenaTower | null,
      artworkUrl: row.artworkUrl ?? null,
      thumbnailUrl: row.thumbnailUrl ?? row.artworkUrl ?? null,
      mediaAssetId: row.mediaAssetId ?? null,
      prompt: row.prompt ?? null,
      style: row.style ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      stats: row.stats && typeof row.stats === 'object' ? row.stats : {},
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      createdByProfileId: row.createdByProfileId ?? null,
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
    };
  }

  async listCards(query: ListCardsQuery = {}): Promise<CollectibleHeroCardDto[]> {
    const heroes = await this.heroesService.findAll();
    const heroById = new Map(heroes.map((h) => [h.id, h]));
    const heroByKey = new Map<string, (typeof heroes)[number]>();
    for (const h of heroes) {
      heroByKey.set(h.id.toLowerCase(), h);
      heroByKey.set(h.handle.toLowerCase(), h);
    }

    let items: CollectibleHeroCardDto[];
    try {
      const { rows } = await this.db.query(`
        SELECT
          c.id,
          c.hero_id AS "heroId",
          h.name AS "heroName",
          h.avatar_icon AS "heroAvatarIcon",
          h.avatar_image_url AS "heroAvatarImageUrl",
          h.accent_color AS "heroAccentColor",
          c.slug,
          c.title,
          c.subtitle,
          c.description,
          c.card_type::text AS "cardType",
          c.rarity::text AS rarity,
          c.era,
          c.intent,
          c.tower,
          c.artwork_url AS "artworkUrl",
          c.thumbnail_url AS "thumbnailUrl",
          c.media_asset_id AS "mediaAssetId",
          c.prompt,
          c.style,
          COALESCE(c.tags, '{}'::text[]) AS tags,
          COALESCE(c.stats, '{}'::jsonb) AS stats,
          c.visibility,
          c.created_by_profile_id::text AS "createdByProfileId",
          c.created_at AS "createdAt",
          c.updated_at AS "updatedAt"
        FROM hero_cards c
        JOIN heroes h ON h.id = c.hero_id
        ORDER BY c.created_at DESC
      `);
      items = rows.length > 0 ? rows.map((r) => this.mapRow(r)) : this.enrichMemoryCards(heroById);
    } catch {
      items = this.enrichMemoryCards(heroById);
    }

    const rawHeroFilter = query.heroId?.trim().toLowerCase();
    const resolvedHero = rawHeroFilter ? heroByKey.get(rawHeroFilter) : undefined;
    const heroFilter = resolvedHero ? resolvedHero.id.toLowerCase() : rawHeroFilter;
    const typeFilter = query.cardType?.trim().toUpperCase();
    const rarityFilter = query.rarity?.trim().toUpperCase();
    const towerFilter = query.tower?.trim().toUpperCase();
    const eraFilter = query.era?.trim().toLowerCase();
    const search = query.search?.trim().toLowerCase();

    return items.filter((card) => {
      if (heroFilter && card.heroId.toLowerCase() !== heroFilter) return false;
      if (typeFilter && typeFilter !== 'ALL' && card.cardType !== typeFilter) return false;
      if (rarityFilter && rarityFilter !== 'ALL' && card.rarity !== rarityFilter) return false;
      if (towerFilter && towerFilter !== 'ALL' && (card.tower || '').toUpperCase() !== towerFilter) {
        return false;
      }
      if (eraFilter && (card.era || '').toLowerCase() !== eraFilter) return false;
      if (search) {
        const hay = [
          card.title,
          card.subtitle ?? '',
          card.description ?? '',
          card.era ?? '',
          card.heroName ?? '',
          ...card.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  private enrichMemoryCards(
    heroById: Map<string, Awaited<ReturnType<HeroesService['findAll']>>[number]>,
  ): CollectibleHeroCardDto[] {
    return Array.from(this.memoryCards.values()).map((card) => {
      const hero = heroById.get(card.heroId);
      if (!hero) return card;
      return {
        ...card,
        heroName: card.heroName ?? hero.name,
        heroAvatarIcon: card.heroAvatarIcon ?? hero.avatarIcon,
        heroAvatarImageUrl: card.heroAvatarImageUrl ?? hero.avatarImageUrl ?? null,
        heroAccentColor: card.heroAccentColor ?? hero.accentColor,
      };
    });
  }

  async getCard(idOrSlug: string): Promise<CollectibleHeroCardDto> {
    const clean = (idOrSlug || '').trim();
    const all = await this.listCards();
    const found = all.find((c) => c.id === clean || c.slug.toLowerCase() === clean.toLowerCase());
    if (!found) {
      throw new NotFoundException(`Карточка '${clean}' не найдена.`);
    }
    return found;
  }

  async createCard(
    dto: CreateHeroCardDto,
    caller?: HeroCallerContext,
  ): Promise<CollectibleHeroCardDto> {
    const title = dto.title?.trim();
    if (!title) {
      throw new BadRequestException('Заголовок карточки (title) обязателен.');
    }
    const hero = await this.heroesService.findOne(dto.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    const cardType = (
      VALID_TYPE_SET.has((dto.cardType || '').toUpperCase())
        ? dto.cardType!.toUpperCase()
        : 'SKIN'
    ) as HeroCardType;
    const rarity = (
      VALID_RARITY_SET.has((dto.rarity || '').toUpperCase())
        ? dto.rarity!.toUpperCase()
        : 'RARE'
    ) as HeroCardRarity;

    let artworkUrl = dto.artworkUrl?.trim() || null;
    let thumbnailUrl = dto.thumbnailUrl?.trim() || null;
    let mediaAssetId = dto.mediaAssetId?.trim() || null;

    const inlineData = dto.dataBase64?.trim() || (artworkUrl?.startsWith('data:') ? artworkUrl : '');
    if (inlineData) {
      const resolvedMime =
        dto.mimeType?.trim().toLowerCase() ||
        inlineData.match(/^data:([^;]+);base64,/i)?.[1]?.toLowerCase() ||
        'image/png';
      const ext =
        resolvedMime === 'image/webp'
          ? 'webp'
          : resolvedMime === 'image/gif'
            ? 'gif'
            : resolvedMime === 'image/jpeg' || resolvedMime === 'image/jpg'
              ? 'jpg'
              : 'png';
      const uploadRes = await this.mediaSeasons.uploadMediaAttachment({
        filename: dto.filename?.trim() || `${hero.id}-card-${Date.now()}.${ext}`,
        mimeType: resolvedMime,
        dataBase64: inlineData,
        caption: title,
        prompt: dto.prompt?.trim() || undefined,
        visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        folderPath: `universe/characters/${hero.id}/cards`,
        tags: [`character:${hero.id}`, 'hero-card', `card-type:${cardType.toLowerCase()}`],
      });
      artworkUrl = uploadRes.attachment.url;
      thumbnailUrl = uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url;
      mediaAssetId = uploadRes.attachment.mediaAssetId || mediaAssetId;
    } else if (mediaAssetId && !artworkUrl) {
      const resolved = await this.mediaSeasons
        .resolveMediaHubAttachments([mediaAssetId], { trackUsage: false })
        .catch(() => []);
      if (resolved[0]) {
        artworkUrl = resolved[0].url;
        thumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
      }
    }

    const id = `card-${crypto.randomUUID().slice(0, 12)}`;
    const slugBase = (dto.slug?.trim() || `${hero.handle}-${title}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    const slug = `${slugBase || 'card'}-${id.slice(-4)}`;
    const now = new Date().toISOString();

    const record: CollectibleHeroCardDto = {
      id,
      heroId: hero.id,
      heroName: hero.name,
      heroAvatarIcon: hero.avatarIcon,
      heroAvatarImageUrl: hero.avatarImageUrl ?? null,
      heroAccentColor: hero.accentColor,
      slug,
      title,
      subtitle: dto.subtitle?.trim() || null,
      description: dto.description?.trim() || null,
      cardType,
      rarity,
      era: dto.era?.trim() || hero.era || null,
      intent: dto.intent || 'showcase',
      tower: dto.tower || hero.tower || null,
      artworkUrl,
      thumbnailUrl: thumbnailUrl || artworkUrl,
      mediaAssetId,
      prompt: dto.prompt?.trim() || null,
      style: dto.style?.trim() || null,
      tags: Array.isArray(dto.tags) ? dto.tags : [],
      stats: dto.stats && typeof dto.stats === 'object' ? dto.stats : {},
      visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      createdByProfileId: caller?.profileId ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryCards.set(record.id, record);
    try {
      await this.db.query(
        `
          INSERT INTO hero_cards (
            id, hero_id, slug, title, subtitle, description,
            card_type, rarity, era, intent, tower,
            artwork_url, thumbnail_url, media_asset_id, prompt, style,
            tags, stats, visibility, created_by_profile_id
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::"HeroCardType", $8::"HeroCardRarity", $9, $10, $11,
            $12, $13, $14, $15, $16,
            $17, $18::jsonb, $19, $20::uuid
          )
        `,
        [
          record.id,
          record.heroId,
          record.slug,
          record.title,
          record.subtitle,
          record.description,
          record.cardType,
          record.rarity,
          record.era,
          record.intent,
          record.tower,
          record.artworkUrl,
          record.thumbnailUrl,
          record.mediaAssetId,
          record.prompt,
          record.style,
          record.tags,
          JSON.stringify(record.stats),
          record.visibility,
          record.createdByProfileId,
        ],
      );
    } catch {
      // Memory fallback updated
    }

    void this.bus?.publish({
      domain: 'card',
      event: 'created',
      dedupKey: `card:created:${record.id}`,
      tags: ['card', `hero:${record.heroId}`, ...(record.tower ? [`tower:${record.tower.toLowerCase()}`] : [])],
      payload: { card: record },
    });

    return record;
  }

  async updateCard(
    idOrSlug: string,
    dto: UpdateHeroCardDto,
    caller?: HeroCallerContext,
  ): Promise<CollectibleHeroCardDto> {
    const current = await this.getCard(idOrSlug);
    const hero = await this.heroesService.findOne(current.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    let nextArtworkUrl = dto.artworkUrl !== undefined ? dto.artworkUrl : current.artworkUrl;
    let nextThumbnailUrl =
      dto.thumbnailUrl !== undefined
        ? dto.thumbnailUrl
        : dto.artworkUrl !== undefined
          ? dto.artworkUrl
          : current.thumbnailUrl;
    let nextMediaAssetId = dto.mediaAssetId !== undefined ? dto.mediaAssetId : current.mediaAssetId;

    if (dto.mediaAssetId && dto.artworkUrl === undefined) {
      const resolved = await this.mediaSeasons
        .resolveMediaHubAttachments([dto.mediaAssetId], { trackUsage: false })
        .catch(() => []);
      if (resolved[0]) {
        nextArtworkUrl = resolved[0].url;
        nextThumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
      }
    }

    const next: CollectibleHeroCardDto = {
      ...current,
      ...(dto.title !== undefined ? { title: dto.title.trim() || current.title } : {}),
      ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.cardType !== undefined && VALID_TYPE_SET.has(dto.cardType) ? { cardType: dto.cardType } : {}),
      ...(dto.rarity !== undefined && VALID_RARITY_SET.has(dto.rarity) ? { rarity: dto.rarity } : {}),
      ...(dto.era !== undefined ? { era: dto.era } : {}),
      ...(dto.intent !== undefined ? { intent: dto.intent } : {}),
      artworkUrl: nextArtworkUrl,
      thumbnailUrl: nextThumbnailUrl,
      mediaAssetId: nextMediaAssetId,
      ...(dto.prompt !== undefined ? { prompt: dto.prompt } : {}),
      ...(dto.style !== undefined ? { style: dto.style } : {}),
      ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
      ...(dto.stats !== undefined ? { stats: dto.stats } : {}),
      updatedAt: new Date().toISOString(),
    };

    this.memoryCards.set(next.id, next);
    try {
      await this.db.query(
        `
          UPDATE hero_cards
          SET
            title = $2,
            subtitle = $3,
            description = $4,
            card_type = $5::"HeroCardType",
            rarity = $6::"HeroCardRarity",
            era = $7,
            intent = $8,
            artwork_url = $9,
            thumbnail_url = $10,
            media_asset_id = $11,
            prompt = $12,
            style = $13,
            tags = $14,
            stats = $15::jsonb,
            updated_at = NOW()
          WHERE id = $1
        `,
        [
          next.id,
          next.title,
          next.subtitle,
          next.description,
          next.cardType,
          next.rarity,
          next.era,
          next.intent,
          next.artworkUrl,
          next.thumbnailUrl,
          next.mediaAssetId,
          next.prompt,
          next.style,
          next.tags,
          JSON.stringify(next.stats),
        ],
      );
    } catch {
      // Memory fallback updated
    }

    void this.bus?.publish({
      domain: 'card',
      event: 'updated',
      dedupKey: `card:updated:${next.id}:${Date.now()}`,
      tags: ['card', `hero:${next.heroId}`, ...(next.tower ? [`tower:${next.tower.toLowerCase()}`] : [])],
      payload: { card: next },
    });

    return next;
  }

  async deleteCard(idOrSlug: string, caller?: HeroCallerContext): Promise<{ deleted: boolean; id: string }> {
    const current = await this.getCard(idOrSlug);
    const hero = await this.heroesService.findOne(current.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    this.memoryCards.delete(current.id);
    try {
      await this.db.query(`DELETE FROM hero_cards WHERE id = $1`, [current.id]);
    } catch {
      // Memory fallback updated
    }
    return { deleted: true, id: current.id };
  }
}
