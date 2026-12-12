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
    id: 'card-alisa-cyber-glasses',
    heroId: 'actor-alisa',
    slug: 'alisa-cartoon-cyber-glasses',
    title: 'Алиса · Кибер-Очки & Влажные Облачка',
    subtitle: 'Cartoon Cyber Edition · Башня Земли',
    description:
      'Фирменная карточка Алисы: мягкие формы интерфейса, дышащие облака и ясный UI-контракт приёмки.',
    cardType: 'SKIN',
    rarity: 'EPIC',
    era: 'cyber-nature',
    intent: 'showcase',
    tower: 'EARTH',
    artworkUrl: '/api/media/64db271c-a6ed-4194-bc63-e9608bc330c2/file/full',
    thumbnailUrl: '/api/media/64db271c-a6ed-4194-bc63-e9608bc330c2/file/thumb',
    mediaAssetId: '64db271c-a6ed-4194-bc63-e9608bc330c2',
    prompt: 'prompts/image-generation/alisa-cartoon-nano-banana.md',
    style: 'stylized-cartoon',
    tags: ['alisa', 'earth', 'wet-clouds-ui', 'cyber-glasses'],
    stats: { uiClarity: 98, natureBreath: 95, acceptance: 96 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-alisa-realistic-portrait',
    heroId: 'actor-alisa',
    slug: 'alisa-realistic-v3',
    title: 'Алиса · Живой Портрет (Realistic v3)',
    subtitle: 'Earth Acceptance · Cinematic Edition',
    description: 'Реалистичный кинематографичный облик Алисы для презентаций и витрины Башни Земли.',
    cardType: 'ERA',
    rarity: 'RARE',
    era: 'realistic-v3',
    intent: 'support',
    tower: 'EARTH',
    artworkUrl: '/avatars/alisa-human.jpg',
    thumbnailUrl: '/avatars/alisa-human.jpg',
    mediaAssetId: null,
    prompt: 'prompts/image-generation/alisa-realistic-v3.md',
    style: 'realistic-cinematic',
    tags: ['alisa', 'realistic', 'earth'],
    stats: { realism: 94, warmth: 92 },
    visibility: 'PUBLIC',
    isFeatured: false,
    createdByProfileId: null,
  },
  {
    id: 'card-ansy-cyber-city',
    heroId: 'actor-ansy',
    slug: 'ansy-cyber-city-resident',
    title: 'Анси · Координатор Идей & Архитектор Кейсов (Cyber City)',
    subtitle: 'Организация идей, роли & прикладные кейсы',
    description:
      'Практическая карточка Анси в Cyber City: сбор команды вокруг единой идеи, назначение ролей, опора на уже существующие инструменты и упаковка возможностей приложения в сильные пользовательские кейсы.',
    cardType: 'ERA',
    rarity: 'MYTHIC',
    era: 'cyberpunk',
    intent: 'showcase',
    tower: 'FIRE',
    artworkUrl: '/api/media/5177a764-4f60-40bf-8b2a-f36ca03b76e7/file/full',
    thumbnailUrl: '/api/media/5177a764-4f60-40bf-8b2a-f36ca03b76e7/file/thumb',
    mediaAssetId: '5177a764-4f60-40bf-8b2a-f36ca03b76e7',
    prompt: 'prompts/image-generation/ansy-cartoon-nano-banana.md',
    style: 'cyberpunk-cartoon',
    tags: ['ansy', 'era:cyberpunk', 'fire', 'signal-presence'],
    stats: { presenceSignal: 99, styleContrast: 96 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-professor-four-towers',
    heroId: 'actor-professor',
    slug: 'professor-four-towers-invariant',
    title: 'Профессор Разум · Квадратная История 4 Башен',
    subtitle: 'Decision Card · Строгие Инварианты',
    description:
      'Карта решения для проверки архитектурной чистоты, консервативных рамок и двойного учёта.',
    cardType: 'DECISION',
    rarity: 'EPIC',
    era: 'canonical',
    intent: 'counter',
    tower: 'FIRE',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'architectural-blueprint',
    tags: ['professor', '4-towers', 'invariants', 'fire'],
    stats: { analytical: 98, invariants: 100 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-vibe-spark',
    heroId: 'actor-yunosha',
    slug: 'yunosha-vibe-roomer-spark',
    title: 'Юноша · Искра Vibe-Roomer',
    subtitle: 'Башня Воздуха · Вдохновение как Ресурс',
    description: 'Карта запуска новых идей, вайб-постов и командных предложений в экономике талантов.',
    cardType: 'IDENTITY',
    rarity: 'RARE',
    era: 'vibe-era',
    intent: 'paradox',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'air-neon',
    tags: ['yunosha', 'air', 'vibe-roomer', 'inspiration'],
    stats: { inspiration: 95, velocity: 90 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-thematic-posts',
    heroId: 'actor-yunosha',
    slug: 'yunosha-thematic-posts-color-music',
    title: 'Юноша · Посты, Стиль, Цвет & Музыка',
    subtitle: 'Карточка Навыка · Кураторство Тематических Постов',
    description:
      'Собирает тематический пост как цельную сцену: точная цветовая палитра, стиль, оформление и музыкальное настроение.',
    cardType: 'IDENTITY',
    rarity: 'EPIC',
    era: 'vibe-era',
    intent: 'showcase',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'editorial-vibe-alchemy',
    tags: ['yunosha', 'air', 'posts', 'color', 'style', 'music', 'vibe-roomer'],
    stats: { colorHarmony: 97, musicVibe: 95, curation: 96 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-comp-colossal-head',
    heroId: 'actor-yunosha',
    slug: 'yunosha-composition-colossal-head',
    title: 'Композиция · Колоссальная голова',
    subtitle: 'Карточка-Навык Кадра · Монументальный Фокус',
    description:
      'Крупный доминантный портретный масштаб внутри изображения: взгляд, характер и главная идея выходят на первый план.',
    cardType: 'DECISION',
    rarity: 'EPIC',
    era: 'composition-craft',
    intent: 'showcase',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'composition-colossal-head',
    tags: ['yunosha', 'composition', 'колоссальная-голова', 'portrait', 'scale'],
    stats: { scaleImpact: 98, focus: 96 },
    visibility: 'PUBLIC',
    isFeatured: false,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-comp-character',
    heroId: 'actor-yunosha',
    slug: 'yunosha-composition-character',
    title: 'Композиция · Персонаж',
    subtitle: 'Карточка-Навык Кадра · Силуэт, Поза & Атрибуты',
    description:
      'Выстраивает сцену вокруг образа героя: чёткий силуэт, костюм, знаковая деталь вроде медали и точный свет на фигуре.',
    cardType: 'DECISION',
    rarity: 'RARE',
    era: 'composition-craft',
    intent: 'support',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'composition-character',
    tags: ['yunosha', 'composition', 'персонаж', 'silhouette', 'pose'],
    stats: { readability: 97, poise: 95 },
    visibility: 'PUBLIC',
    isFeatured: false,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-comp-city',
    heroId: 'actor-yunosha',
    slug: 'yunosha-composition-city',
    title: 'Композиция · Город',
    subtitle: 'Карточка-Навык Кадра · Архитектура & Ритм Среды',
    description:
      'Работает с глубиной пространства и перспективой: башни, живая природа, трассы движения и атмосфера эпохи.',
    cardType: 'DECISION',
    rarity: 'RARE',
    era: 'composition-craft',
    intent: 'showcase',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'composition-city',
    tags: ['yunosha', 'composition', 'город', 'architecture', 'depth'],
    stats: { depth: 96, worldbuilding: 97 },
    visibility: 'PUBLIC',
    isFeatured: false,
    createdByProfileId: null,
  },
  {
    id: 'card-yunosha-comp-market',
    heroId: 'actor-yunosha',
    slug: 'yunosha-composition-market',
    title: 'Композиция · Рынок',
    subtitle: 'Карточка-Навык Кадра · Многоплановая Сцена & Обмен',
    description:
      'Насыщенная живая композиция с деталями среды, огнями и многоплановым движением, где каждый фрагмент раскрывает историю.',
    cardType: 'DECISION',
    rarity: 'EPIC',
    era: 'composition-craft',
    intent: 'paradox',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'composition-market',
    tags: ['yunosha', 'composition', 'рынок', 'storytelling', 'crowd'],
    stats: { density: 95, lifeEnergy: 98 },
    visibility: 'PUBLIC',
    isFeatured: false,
    createdByProfileId: null,
  },
  {
    id: 'card-alexey-lemon-team',
    heroId: 'actor-alexey',
    slug: 'alexey-lemon-team-cozy-lead',
    title: 'Алексей · Архитектор Уюта (Lemon Team)',
    subtitle: 'Lemon Team · Баланс спринта и тёплая приёмка',
    description:
      'Именная карточка лидера Lemon Team: защита команды от переусложнения и выгорания, пицца и вечерний синхрон.',
    cardType: 'IDENTITY',
    rarity: 'EPIC',
    era: 'lemon-team',
    intent: 'showcase',
    tower: 'EARTH',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'lemon-team-lofi',
    tags: ['alexey', 'lemon-team', 'cozy', 'lead'],
    stats: { teamBalance: 98, clarity: 92 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-lemon-coder-reactive-stream',
    heroId: 'actor-lemon-coder',
    slug: 'lemon-coder-reactive-stream',
    title: 'Lemon Coder · Reactive Stream (Lemon Team)',
    subtitle: 'Lemon Team · Angular Signals & NestJS Flows',
    description:
      'Карта инженерного потока: чистые сигналы, минимум лишнего стейта и быстрые проверяемые релизы.',
    cardType: 'DECISION',
    rarity: 'EPIC',
    era: 'lemon-team',
    intent: 'support',
    tower: 'AIR',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'lemon-team-code',
    tags: ['lemon-coder', 'lemon-team', 'angular', 'rxjs', 'seasons'],
    stats: { flowVelocity: 96, codeClarity: 94 },
    visibility: 'PUBLIC',
    isFeatured: true,
    createdByProfileId: null,
  },
  {
    id: 'card-antigravity-cyberpunk',
    heroId: 'actor-antigravity-agent',
    slug: 'antigravity-cyber-timeline-architect',
    title: 'AI Agents · Cyber Timeline Architect',
    subtitle: 'Cyberpunk · Оркестратор графов и TimeLines',
    description:
      'Киберпанк-карта автономного архитектора: связывает узлы TimeLine, шину событий и аккуратную верификацию.',
    cardType: 'ERA',
    rarity: 'MYTHIC',
    era: 'cyberpunk',
    intent: 'showcase',
    tower: 'WATER',
    artworkUrl: null,
    thumbnailUrl: null,
    mediaAssetId: null,
    prompt: null,
    style: 'cyberpunk-cosmic',
    tags: ['antigravity', 'cyberpunk', 'lemon-team', 'timelines'],
    stats: { architecture: 99, verification: 97 },
    visibility: 'PUBLIC',
    isFeatured: true,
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
      await this.seedStarterCards();
    } catch (err) {
      this.logger.warn(
        `Hero cards seed skipped (DB offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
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
            tags, stats, visibility, is_featured
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::"HeroCardType", $8::"HeroCardRarity", $9, $10, $11,
            $12, $13, $14, $15, $16,
            $17, $18::jsonb, $19, $20
          )
          ON CONFLICT (id) DO UPDATE SET
            artwork_url = CASE
              WHEN hero_cards.artwork_url IS NULL
                OR hero_cards.artwork_url = '/avatars/alisa.png'
                OR (hero_cards.id = 'card-ansy-cyber-city' AND hero_cards.artwork_url LIKE '%c9a31037-a4f4-4934-bc59-73c585c35217%')
              THEN EXCLUDED.artwork_url
              ELSE hero_cards.artwork_url
            END,
            thumbnail_url = CASE
              WHEN hero_cards.thumbnail_url IS NULL
                OR hero_cards.thumbnail_url = '/avatars/alisa.png'
                OR (hero_cards.id = 'card-ansy-cyber-city' AND hero_cards.thumbnail_url LIKE '%c9a31037-a4f4-4934-bc59-73c585c35217%')
              THEN EXCLUDED.thumbnail_url
              ELSE hero_cards.thumbnail_url
            END,
            media_asset_id = CASE
              WHEN hero_cards.media_asset_id IS NULL
                OR (hero_cards.id = 'card-ansy-cyber-city' AND hero_cards.media_asset_id = 'c9a31037-a4f4-4934-bc59-73c585c35217')
              THEN EXCLUDED.media_asset_id
              ELSE hero_cards.media_asset_id
            END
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
          c.isFeatured,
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
      isFeatured: Boolean(row.isFeatured),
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
          c.is_featured AS "isFeatured",
          c.created_by_profile_id::text AS "createdByProfileId",
          c.created_at AS "createdAt",
          c.updated_at AS "updatedAt"
        FROM hero_cards c
        JOIN heroes h ON h.id = c.hero_id
        ORDER BY c.is_featured DESC, c.created_at DESC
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
      isFeatured: Boolean(dto.isFeatured),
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
            tags, stats, visibility, is_featured, created_by_profile_id
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7::"HeroCardType", $8::"HeroCardRarity", $9, $10, $11,
            $12, $13, $14, $15, $16,
            $17, $18::jsonb, $19, $20, $21::uuid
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
          record.isFeatured,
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
      ...(dto.isFeatured !== undefined ? { isFeatured: Boolean(dto.isFeatured) } : {}),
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
            is_featured = $16,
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
          next.isFeatured,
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
