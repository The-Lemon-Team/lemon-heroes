import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type {
  ArenaTower,
  HeroFeedEventCategory,
  HeroFeedEventKind,
  HeroMediaAttachmentDto,
  HeroPathwayEventDto,
  HeroPathwayEventType,
  HeroPostDto,
  HeroPostReactionSummaryDto,
  HeroRelationDto,
  HeroRelationType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import { HeroCallerContext, HeroesService } from '../heroes/heroes.service';
import { MediaSeasonsService } from '../media/media-seasons.service';
import {
  CreateHeroPostDto,
  CreateHeroRelationDto,
  ReactHeroPostDto,
  VALID_INTENTS,
  VALID_RELATION_TYPES,
} from './social.dto';

const VALID_INTENT_SET = new Set<string>(VALID_INTENTS);
const VALID_RELATION_SET = new Set<string>(VALID_RELATION_TYPES);

export interface ListFeedQuery {
  tower?: string;
  heroId?: string;
  intent?: string;
  eventKind?: string;
  category?: string;
  vectorTag?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeReplies?: boolean;
}

export interface CreateAnnouncementPostInput {
  heroId: string;
  coHeroId?: string | null;
  postType?: 'thought' | 'action' | 'proposal' | 'dialogue';
  intent?: ShowcaseAssetIntent;
  eventKind: HeroFeedEventKind;
  sourceApp?: string;
  eventMeta?: Record<string, unknown>;
  externalEventId?: string;
  tower?: ArenaTower | null;
  title?: string | null;
  text: string;
  moodEmoji?: string | null;
  vectorTag?: string | null;
  tags?: string[];
  mediaAttachments?: HeroMediaAttachmentDto[];
  cardId?: string | null;
  syncToSeasons?: boolean;
}

export interface RecordPathwayEventInput {
  heroId: string;
  eventType: HeroPathwayEventType;
  title: string;
  description?: string | null;
  towerFrom?: string | null;
  towerTo?: string | null;
  waypointId?: string | null;
  waypointTitle?: string | null;
  waypointStage?: string | null;
  taskId?: string | null;
  taskTitle?: string | null;
  achievementId?: string | null;
  sourceApp?: string;
  externalEventId?: string | null;
  metadata?: Record<string, unknown>;
}

interface RawPostRecord {
  id: string;
  heroId: string;
  coHeroId: string | null;
  authorProfileId: string | null;
  parentPostId: string | null;
  postType: 'thought' | 'action' | 'proposal' | 'dialogue';
  intent: ShowcaseAssetIntent;
  eventKind: HeroFeedEventKind;
  sourceApp: string | null;
  eventMeta: Record<string, unknown>;
  externalEventId: string | null;
  tower: ArenaTower | null;
  title: string | null;
  text: string;
  moodEmoji: string | null;
  vectorTag: string | null;
  tags: string[];
  mediaAttachments: HeroMediaAttachmentDto[];
  cardId: string | null;
  isPinned: boolean;
  seasonsNoteId: string | null;
  seasonsFeedSlug: string | null;
  seasonsSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface RawReactionRecord {
  id: string;
  postId: string;
  reactorHeroId: string;
  emoji: string;
  authorProfileId: string | null;
  createdAt: string;
}

const STARTER_POSTS: RawPostRecord[] = [
  {
    id: 'seed-post-alisa-wet-clouds',
    heroId: 'actor-alisa',
    coHeroId: null,
    authorProfileId: null,
    parentPostId: null,
    postType: 'proposal',
    intent: 'showcase',
    eventKind: 'manual',
    sourceApp: 'lemon-heroes',
    eventMeta: {},
    externalEventId: null,
    tower: 'EARTH',
    title: 'Главный элемент интерфейса: влажные облачка, горы и уют вечера',
    text: 'Любая техническая витрина и решение агента оживают только тогда, когда в них есть дыхание природы, мягкий свет и ясность приёмки. #vector:wet-clouds-ui #vector:earth-acceptance #character-views',
    moodEmoji: '🌧️',
    vectorTag: 'wet-clouds-ui',
    tags: ['vector:wet-clouds-ui', 'vector:earth-acceptance', 'character-views', 'earth'],
    mediaAttachments: [],
    cardId: 'card-alisa-cyber-glasses',
    isPinned: true,
    seasonsNoteId: null,
    seasonsFeedSlug: 'character-actor-alisa',
    seasonsSyncedAt: null,
    createdAt: '2026-11-29T01:30:00.000Z',
    updatedAt: '2026-11-29T01:30:00.000Z',
  },
  {
    id: 'seed-post-ansy-cyber-city',
    heroId: 'actor-ansy',
    coHeroId: 'actor-alisa',
    authorProfileId: null,
    parentPostId: null,
    postType: 'proposal',
    intent: 'showcase',
    eventKind: 'manual',
    sourceApp: 'lemon-heroes',
    eventMeta: {},
    externalEventId: null,
    tower: 'FIRE',
    title: 'Карточка Анси: Светлый и Тёмный образы · Житель Cyber City (Эпоха Киберпанка)',
    text: 'Сигнал присутствия активен! В светлом образе — пиджак и листовка; в тёмном — кепка и джоггеры. Ищу соавторов для новых карточек эпохи киберпанка. #era:cyberpunk #vector:cyber-city-resident #vector:signal-presence',
    moodEmoji: '⚡',
    vectorTag: 'cyber-city-resident',
    tags: ['era:cyberpunk', 'vector:cyber-city-resident', 'vector:signal-presence', 'fire'],
    mediaAttachments: [],
    cardId: 'card-ansy-cyber-city',
    isPinned: true,
    seasonsNoteId: null,
    seasonsFeedSlug: 'character-actor-ansy',
    seasonsSyncedAt: null,
    createdAt: '2026-11-29T20:25:00.000Z',
    updatedAt: '2026-11-29T20:25:00.000Z',
  },
  {
    id: 'seed-post-professor-reply-ansy',
    heroId: 'actor-professor',
    coHeroId: null,
    authorProfileId: null,
    parentPostId: 'seed-post-ansy-cyber-city',
    postType: 'dialogue',
    intent: 'support',
    eventKind: 'manual',
    sourceApp: 'lemon-heroes',
    eventMeta: {},
    externalEventId: null,
    tower: 'FIRE',
    title: null,
    text: 'Башня Огня подтверждает: сигналы присутствия и строгие метаданные эпохи отлично ложатся в единый реестр карточек!',
    moodEmoji: '🧠',
    vectorTag: 'cyber-city-resident',
    tags: ['fire', '4-towers'],
    mediaAttachments: [],
    cardId: null,
    isPinned: false,
    seasonsNoteId: null,
    seasonsFeedSlug: 'character-actor-professor',
    seasonsSyncedAt: null,
    createdAt: '2026-11-29T20:40:00.000Z',
    updatedAt: '2026-11-29T20:40:00.000Z',
  },
  {
    id: 'seed-post-yunosha-air-vibe',
    heroId: 'actor-yunosha',
    coHeroId: null,
    authorProfileId: null,
    parentPostId: null,
    postType: 'thought',
    intent: 'paradox',
    eventKind: 'manual',
    sourceApp: 'lemon-heroes',
    eventMeta: {},
    externalEventId: null,
    tower: 'AIR',
    title: 'Соцсеть героев как живая мастерская вайбов',
    text: 'Теперь у каждого персонажа есть собственная лента, союзники, карточки эпох и хранилище визуальных находок. Запускайте свои посты и теги! #vector:vibe-roomer #air',
    moodEmoji: '🌬️',
    vectorTag: 'vibe-roomer',
    tags: ['vector:vibe-roomer', 'air', 'social'],
    mediaAttachments: [],
    cardId: 'card-yunosha-vibe-spark',
    isPinned: true,
    seasonsNoteId: null,
    seasonsFeedSlug: 'character-actor-yunosha',
    seasonsSyncedAt: null,
    createdAt: '2026-11-30T10:15:00.000Z',
    updatedAt: '2026-11-30T10:15:00.000Z',
  },
];

const STARTER_RELATIONS: Array<{
  id: string;
  sourceHeroId: string;
  targetHeroId: string;
  relationType: HeroRelationType;
  note: string;
}> = [
  {
    id: 'rel-alisa-yunosha-ally',
    sourceHeroId: 'actor-alisa',
    targetHeroId: 'actor-yunosha',
    relationType: 'ALLY',
    note: 'Дизайн и вдохновение Vibe-Roomer',
  },
  {
    id: 'rel-ansy-professor-ally',
    sourceHeroId: 'actor-ansy',
    targetHeroId: 'actor-professor',
    relationType: 'ALLY',
    note: 'Башня Огня: сигнал присутствия и архитектура',
  },
  {
    id: 'rel-zeus-hades-rival',
    sourceHeroId: 'actor-zeus',
    targetHeroId: 'actor-hades',
    relationType: 'RIVAL',
    note: 'Вечный диалог Олимпа и Подземного Архитектора',
  },
  {
    id: 'rel-yunosha-alisa-follow',
    sourceHeroId: 'actor-yunosha',
    targetHeroId: 'actor-alisa',
    relationType: 'FOLLOW',
    note: 'Следит за визуальными находками Башни Земли',
  },
];

@Injectable()
export class SocialService implements OnModuleInit {
  private readonly logger = new Logger(SocialService.name);
  private readonly memoryPosts = new Map<string, RawPostRecord>(
    STARTER_POSTS.map((p) => [p.id, structuredClone(p)]),
  );
  private readonly memoryReactions = new Map<string, RawReactionRecord>();
  private readonly memoryRelations = new Map<string, HeroRelationDto>();
  private readonly memoryPathwayEvents: HeroPathwayEventDto[] = [];

  constructor(
    private readonly db: DatabaseService,
    private readonly heroesService: HeroesService,
    private readonly mediaSeasons: MediaSeasonsService,
    private readonly bus: HeroesBusService,
  ) {
    const now = new Date().toISOString();
    for (const r of STARTER_RELATIONS) {
      this.memoryRelations.set(r.id, {
        ...r,
        createdByProfileId: null,
        createdAt: now,
      });
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.db.ensureSchema();
      await this.seedStarterSocial();
    } catch (err) {
      this.logger.warn(
        `Social DB seed skipped (PostgreSQL offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async seedStarterSocial(): Promise<void> {
    const countRes = await this.db.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM hero_posts');
    if (Number(countRes.rows[0]?.total ?? 0) === 0) {
      for (const p of STARTER_POSTS) {
        await this.insertPostRow(p);
      }
    }
    const relRes = await this.db.query<{ total: string }>('SELECT COUNT(*)::text AS total FROM hero_relations');
    if (Number(relRes.rows[0]?.total ?? 0) === 0) {
      for (const r of STARTER_RELATIONS) {
        await this.db.query(
          `
            INSERT INTO hero_relations (id, source_hero_id, target_hero_id, relation_type, note)
            VALUES ($1, $2, $3, $4::"HeroRelationType", $5)
            ON CONFLICT (source_hero_id, target_hero_id, relation_type) DO NOTHING
          `,
          [r.id, r.sourceHeroId, r.targetHeroId, r.relationType, r.note],
        );
      }
    }
  }

  private async insertPostRow(p: RawPostRecord): Promise<void> {
    await this.db.query(
      `
        INSERT INTO hero_posts (
          id, hero_id, co_hero_id, author_profile_id, parent_post_id,
          post_type, intent, event_kind, source_app, event_meta, external_event_id,
          tower, title, text, mood_emoji, vector_tag,
          tags, media_attachments, card_id, is_pinned,
          seasons_note_id, seasons_feed_slug, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4::uuid, $5,
          $6, $7, $8, $9, $10::jsonb, $11,
          $12, $13, $14, $15, $16,
          $17, $18::jsonb, $19, $20,
          $21, $22, $23::timestamptz, $24::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `,
      [
        p.id,
        p.heroId,
        p.coHeroId,
        p.authorProfileId,
        p.parentPostId,
        p.postType,
        p.intent,
        p.eventKind || 'manual',
        p.sourceApp || 'lemon-heroes',
        JSON.stringify(p.eventMeta ?? {}),
        p.externalEventId ?? null,
        p.tower,
        p.title,
        p.text,
        p.moodEmoji,
        p.vectorTag,
        p.tags,
        JSON.stringify(p.mediaAttachments ?? []),
        p.cardId,
        p.isPinned,
        p.seasonsNoteId,
        p.seasonsFeedSlug,
        p.createdAt,
        p.updatedAt,
      ],
    );
  }

  private extractInlineTags(text: string): string[] {
    const found: string[] = [];
    const re = /#([a-zA-Zа-яА-ЯёЁ0-9_:-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      found.push(m[1].toLowerCase());
    }
    return found;
  }

  private async loadRawPostsAndReactions(): Promise<{
    posts: RawPostRecord[];
    reactions: RawReactionRecord[];
  }> {
    try {
      const [postRes, reactRes] = await Promise.all([
        this.db.query<any>(`
          SELECT
            id,
            hero_id AS "heroId",
            co_hero_id AS "coHeroId",
            author_profile_id::text AS "authorProfileId",
            parent_post_id AS "parentPostId",
            post_type AS "postType",
            intent,
            COALESCE(event_kind, 'manual') AS "eventKind",
            source_app AS "sourceApp",
            COALESCE(event_meta, '{}'::jsonb) AS "eventMeta",
            external_event_id AS "externalEventId",
            tower,
            title,
            text,
            mood_emoji AS "moodEmoji",
            vector_tag AS "vectorTag",
            COALESCE(tags, '{}'::text[]) AS tags,
            COALESCE(media_attachments, '[]'::jsonb) AS "mediaAttachments",
            card_id AS "cardId",
            is_pinned AS "isPinned",
            seasons_note_id AS "seasonsNoteId",
            seasons_feed_slug AS "seasonsFeedSlug",
            seasons_synced_at AS "seasonsSyncedAt",
            created_at AS "createdAt",
            updated_at AS "updatedAt"
          FROM hero_posts
          ORDER BY is_pinned DESC, created_at DESC
        `),
        this.db.query<any>(`
          SELECT
            id,
            post_id AS "postId",
            reactor_hero_id AS "reactorHeroId",
            emoji,
            author_profile_id::text AS "authorProfileId",
            created_at AS "createdAt"
          FROM hero_post_reactions
        `),
      ]);

      const posts: RawPostRecord[] =
        postRes.rows.length > 0
          ? postRes.rows.map((r) => ({
              ...r,
              tags: Array.isArray(r.tags) ? r.tags : [],
              mediaAttachments: Array.isArray(r.mediaAttachments) ? r.mediaAttachments : [],
              seasonsSyncedAt: r.seasonsSyncedAt ? new Date(r.seasonsSyncedAt).toISOString() : null,
              createdAt: new Date(r.createdAt).toISOString(),
              updatedAt: new Date(r.updatedAt).toISOString(),
            }))
          : Array.from(this.memoryPosts.values());

      const reactions: RawReactionRecord[] = reactRes.rows.map((r) => ({
        ...r,
        createdAt: new Date(r.createdAt).toISOString(),
      }));

      return { posts, reactions };
    } catch {
      return {
        posts: Array.from(this.memoryPosts.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        ),
        reactions: Array.from(this.memoryReactions.values()),
      };
    }
  }

  private buildReactionSummaries(
    postId: string,
    reactions: RawReactionRecord[],
  ): HeroPostReactionSummaryDto[] {
    const map = new Map<string, string[]>();
    for (const r of reactions) {
      if (r.postId !== postId) continue;
      const list = map.get(r.emoji) ?? [];
      if (!list.includes(r.reactorHeroId)) {
        list.push(r.reactorHeroId);
      }
      map.set(r.emoji, list);
    }
    return Array.from(map.entries()).map(([emoji, reactorHeroIds]) => ({
      emoji,
      count: reactorHeroIds.length,
      reactorHeroIds,
    }));
  }

  async listFeed(query: ListFeedQuery = {}): Promise<HeroPostDto[]> {
    const [{ posts, reactions }, heroes] = await Promise.all([
      this.loadRawPostsAndReactions(),
      this.heroesService.findAll(),
    ]);
    const heroMap = new Map(heroes.map((h) => [h.id, h]));

    const toDto = (raw: RawPostRecord, replies: HeroPostDto[] = []): HeroPostDto => {
      const hero = heroMap.get(raw.heroId);
      const coHero = raw.coHeroId ? heroMap.get(raw.coHeroId) : undefined;
      return {
        id: raw.id,
        heroId: raw.heroId,
        heroName: hero?.name || raw.heroId,
        heroHandle: hero?.handle || raw.heroId,
        heroAvatarIcon: hero?.avatarIcon || 'person',
        heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
        heroAccentColor: hero?.accentColor || 'amber',
        coHeroId: raw.coHeroId,
        coHeroName: coHero?.name ?? null,
        authorProfileId: raw.authorProfileId,
        parentPostId: raw.parentPostId,
        postType: raw.postType,
        intent: raw.intent,
        eventKind: raw.eventKind || 'manual',
        sourceApp: raw.sourceApp ?? 'lemon-heroes',
        eventMeta: raw.eventMeta ?? {},
        tower: raw.tower ?? hero?.tower ?? null,
        title: raw.title,
        text: raw.text,
        moodEmoji: raw.moodEmoji,
        vectorTag: raw.vectorTag,
        tags: raw.tags,
        mediaAttachments: raw.mediaAttachments,
        cardId: raw.cardId,
        isPinned: raw.isPinned,
        reactions: this.buildReactionSummaries(raw.id, reactions),
        repliesCount: replies.length,
        replies,
        seasonsNoteId: raw.seasonsNoteId,
        seasonsFeedSlug: raw.seasonsFeedSlug,
        seasonsSyncedAt: raw.seasonsSyncedAt,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      };
    };

    const repliesByParent = new Map<string, HeroPostDto[]>();
    for (const raw of posts) {
      if (!raw.parentPostId) continue;
      const list = repliesByParent.get(raw.parentPostId) ?? [];
      list.push(toDto(raw));
      repliesByParent.set(raw.parentPostId, list);
    }
    for (const list of repliesByParent.values()) {
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }

    const towerFilter = query.tower?.trim().toUpperCase();
    const heroFilter = query.heroId?.trim().toLowerCase();
    const intentFilter = query.intent?.trim().toLowerCase();
    const eventKindFilter = query.eventKind?.trim().toLowerCase();
    const categoryFilter = (query.category?.trim().toLowerCase() || 'all') as HeroFeedEventCategory;
    const vectorFilter = query.vectorTag?.trim().toLowerCase().replace(/^vector:/, '');
    const search = query.search?.trim().toLowerCase();

    const roots = posts
      .filter((p) => (query.includeReplies ? true : !p.parentPostId))
      .map((raw) => toDto(raw, repliesByParent.get(raw.id) ?? []))
      .filter((post) => {
        if (towerFilter && towerFilter !== 'ALL' && (post.tower || '').toUpperCase() !== towerFilter) {
          return false;
        }
        if (
          heroFilter &&
          post.heroId.toLowerCase() !== heroFilter &&
          post.heroHandle.toLowerCase() !== heroFilter &&
          (post.coHeroId || '').toLowerCase() !== heroFilter
        ) {
          return false;
        }
        if (intentFilter && intentFilter !== 'all' && post.intent !== intentFilter) {
          return false;
        }
        const postKind = (post.eventKind || 'manual').toLowerCase();
        if (eventKindFilter && eventKindFilter !== 'all' && postKind !== eventKindFilter) {
          return false;
        }
        if (categoryFilter && categoryFilter !== 'all') {
          if (categoryFilter === 'posts' && postKind !== 'manual') return false;
          if (
            categoryFilter === 'heroes' &&
            postKind !== 'hero_created' &&
            postKind !== 'avatar_updated' &&
            postKind !== 'skill_upserted'
          ) {
            return false;
          }
          if (
            categoryFilter === 'media' &&
            postKind !== 'media_added' &&
            postKind !== 'card_created' &&
            postKind !== 'card_updated' &&
            postKind !== 'avatar_updated'
          ) {
            return false;
          }
          if (categoryFilter === 'music' && postKind !== 'music_added') {
            return false;
          }
          if (
            categoryFilter === 'descriptions' &&
            postKind !== 'hero_updated' &&
            postKind !== 'skill_upserted'
          ) {
            return false;
          }
          if (
            categoryFilter === 'space' &&
            postKind !== 'tower_changed' &&
            postKind !== 'waypoint_updated' &&
            postKind !== 'task_completed' &&
            postKind !== 'achievement_awarded'
          ) {
            return false;
          }
        }
        if (
          vectorFilter &&
          post.vectorTag?.toLowerCase() !== vectorFilter &&
          !post.tags.some((t) => t.toLowerCase() === `vector:${vectorFilter}` || t.toLowerCase() === vectorFilter)
        ) {
          return false;
        }
        if (search) {
          const hay = [
            post.title ?? '',
            post.text,
            post.heroName,
            post.coHeroName ?? '',
            ...post.tags,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

    const offset = Math.max(0, Number(query.offset ?? 0));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 40)));
    return roots.slice(offset, offset + limit);
  }

  async getPost(postId: string): Promise<HeroPostDto> {
    const all = await this.listFeed({ includeReplies: true, limit: 100 });
    const found = all.find((p) => p.id === postId);
    if (!found) {
      throw new NotFoundException(`Пост '${postId}' не найден.`);
    }
    return found;
  }

  async createPost(
    dto: CreateHeroPostDto,
    caller?: HeroCallerContext,
  ): Promise<{ post: HeroPostDto; seasonsSync: { synced: boolean; feedSlug: string; noteId?: string; error?: string } }> {
    const text = dto.text?.trim();
    if (!text) {
      throw new BadRequestException('Текст поста (text) обязателен.');
    }

    const hero = await this.heroesService.findOne(dto.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    let coHeroId: string | null = null;
    if (dto.coHeroId?.trim()) {
      const co = await this.heroesService.findOne(dto.coHeroId);
      coHeroId = co.id;
    }

    if (dto.parentPostId?.trim()) {
      await this.getPost(dto.parentPostId.trim());
    }

    const vectorTag = dto.vectorTag?.trim().replace(/^#/, '').replace(/^vector:/i, '') || null;
    const intent = VALID_INTENT_SET.has((dto.intent || '').toLowerCase())
      ? (dto.intent!.toLowerCase() as ShowcaseAssetIntent)
      : 'showcase';
    const postType = dto.postType || (dto.parentPostId ? 'dialogue' : 'thought');

    const resolvedFromHub: HeroMediaAttachmentDto[] =
      Array.isArray(dto.mediaAssetIds) && dto.mediaAssetIds.length > 0
        ? await this.mediaSeasons.resolveMediaHubAttachments(dto.mediaAssetIds, { trackUsage: false })
        : [];
    const directAttachments: HeroMediaAttachmentDto[] = Array.isArray(dto.mediaAttachments)
      ? dto.mediaAttachments.filter((m) => m && typeof m.url === 'string' && m.url.trim().length > 0)
      : [];
    const seenUrls = new Set<string>();
    const mediaAttachments: HeroMediaAttachmentDto[] = [];
    for (const item of [...resolvedFromHub, ...directAttachments]) {
      const key = item.mediaAssetId || item.url;
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      mediaAttachments.push(item);
    }

    const tags = Array.from(
      new Set([
        ...(Array.isArray(dto.tags) ? dto.tags.map((t) => String(t).replace(/^#/, '').trim()).filter(Boolean) : []),
        ...this.extractInlineTags(text),
        ...(vectorTag ? [`vector:${vectorTag}`] : []),
        ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : []),
        'character-views',
      ]),
    );

    const now = new Date().toISOString();
    const record: RawPostRecord = {
      id: `hpost-${crypto.randomUUID().slice(0, 12)}`,
      heroId: hero.id,
      coHeroId,
      authorProfileId: caller?.profileId ?? null,
      parentPostId: dto.parentPostId?.trim() || null,
      postType,
      intent,
      eventKind: dto.eventKind || 'manual',
      sourceApp: 'lemon-heroes',
      eventMeta: {},
      externalEventId: null,
      tower: hero.tower ?? null,
      title: dto.title?.trim() || null,
      text,
      moodEmoji: dto.moodEmoji?.trim() || '✨',
      vectorTag,
      tags,
      mediaAttachments,
      cardId: dto.cardId?.trim() || null,
      isPinned: Boolean(dto.isPinned),
      seasonsNoteId: null,
      seasonsFeedSlug: `character-${hero.id}`,
      seasonsSyncedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryPosts.set(record.id, structuredClone(record));
    try {
      await this.insertPostRow(record);
    } catch {
      // Memory fallback updated
    }

    void this.bus.publish({
      domain: 'post',
      event: record.parentPostId ? 'replied' : 'created',
      dedupKey: `post:${record.id}`,
      tags: ['social', `hero:${hero.id}`, ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : [])],
      payload: {
        postId: record.id,
        heroId: hero.id,
        parentPostId: record.parentPostId,
        eventKind: record.eventKind,
        title: record.title,
      },
    });

    const seasonsSync = await this.mediaSeasons.syncHeroPostToSeasons({
      post: {
        id: record.id,
        heroId: hero.id,
        postType: record.postType,
        intent: record.intent,
        title: record.title,
        text: record.text,
        moodEmoji: record.moodEmoji,
        tags: record.tags,
        mediaAttachments: record.mediaAttachments,
        authorProfileId: record.authorProfileId,
        createdAt: record.createdAt,
      },
      hero: { id: hero.id, name: hero.name, title: hero.title, tower: hero.tower },
      vectorTags: vectorTag ? [vectorTag] : [],
      todoList: Array.isArray(dto.todoList)
        ? dto.todoList
            .filter((item) => item?.title?.trim())
            .map((item, idx) => ({
              id: item.id || `vec-todo-${idx + 1}`,
              title: item.title.trim(),
              completed: Boolean(item.completed),
              priority: item.priority || 'MEDIUM',
              scope: 'PROJECT',
              author: hero.name,
            }))
        : undefined,
    });

    if (seasonsSync.synced && seasonsSync.noteId) {
      const mem = this.memoryPosts.get(record.id);
      if (mem) {
        mem.seasonsNoteId = seasonsSync.noteId;
        mem.seasonsSyncedAt = new Date().toISOString();
      }
    }

    const hydrated = await this.getPost(record.id);
    return { post: hydrated, seasonsSync };
  }

  async createAnnouncementPost(input: CreateAnnouncementPostInput): Promise<HeroPostDto | null> {
    if (input.externalEventId) {
      for (const existing of this.memoryPosts.values()) {
        if (existing.externalEventId === input.externalEventId) {
          return null;
        }
      }
    }

    let resolvedHeroId = input.heroId;
    let heroTower = input.tower ?? null;
    try {
      const hero = await this.heroesService.findOne(input.heroId);
      resolvedHeroId = hero.id;
      heroTower = input.tower ?? hero.tower ?? null;
    } catch {
      resolvedHeroId = 'actor-antigravity-agent';
    }

    const now = new Date().toISOString();
    const record: RawPostRecord = {
      id: `hpost-ev-${crypto.randomUUID().slice(0, 12)}`,
      heroId: resolvedHeroId,
      coHeroId: input.coHeroId ?? null,
      authorProfileId: null,
      parentPostId: null,
      postType: input.postType || 'action',
      intent: input.intent || 'summary',
      eventKind: input.eventKind,
      sourceApp: input.sourceApp || 'lemon-heroes',
      eventMeta: input.eventMeta ?? {},
      externalEventId: input.externalEventId ?? null,
      tower: heroTower,
      title: input.title ?? null,
      text: input.text,
      moodEmoji: input.moodEmoji ?? '🔔',
      vectorTag: input.vectorTag ?? null,
      tags: Array.from(new Set([...(input.tags ?? []), `event:${input.eventKind}`])),
      mediaAttachments: input.mediaAttachments ?? [],
      cardId: input.cardId ?? null,
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: `character-${resolvedHeroId}`,
      seasonsSyncedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryPosts.set(record.id, structuredClone(record));
    try {
      await this.db.query(
        `
          INSERT INTO hero_posts (
            id, hero_id, co_hero_id, author_profile_id, parent_post_id,
            post_type, intent, event_kind, source_app, event_meta, external_event_id,
            tower, title, text, mood_emoji, vector_tag,
            tags, media_attachments, card_id, is_pinned,
            seasons_note_id, seasons_feed_slug, created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4::uuid, $5,
            $6, $7, $8, $9, $10::jsonb, $11,
            $12, $13, $14, $15, $16,
            $17, $18::jsonb, $19, $20,
            $21, $22, $23::timestamptz, $24::timestamptz
          )
          ON CONFLICT (external_event_id) WHERE external_event_id IS NOT NULL DO NOTHING
        `,
        [
          record.id,
          record.heroId,
          record.coHeroId,
          record.authorProfileId,
          record.parentPostId,
          record.postType,
          record.intent,
          record.eventKind,
          record.sourceApp,
          JSON.stringify(record.eventMeta),
          record.externalEventId,
          record.tower,
          record.title,
          record.text,
          record.moodEmoji,
          record.vectorTag,
          record.tags,
          JSON.stringify(record.mediaAttachments),
          record.cardId,
          record.isPinned,
          record.seasonsNoteId,
          record.seasonsFeedSlug,
          record.createdAt,
          record.updatedAt,
        ],
      );
    } catch {
      // Memory fallback updated
    }

    return this.getPost(record.id).catch(() => null);
  }

  async recordPathwayEvent(input: RecordPathwayEventInput): Promise<HeroPathwayEventDto | null> {
    let resolvedHeroId = input.heroId;
    try {
      const hero = await this.heroesService.findOne(input.heroId);
      resolvedHeroId = hero.id;
    } catch {
      return null;
    }

    if (
      input.externalEventId &&
      this.memoryPathwayEvents.some(
        (e) => e.heroId === resolvedHeroId && e.externalEventId === input.externalEventId,
      )
    ) {
      return null;
    }

    const record: HeroPathwayEventDto = {
      id: `path-${crypto.randomUUID().slice(0, 12)}`,
      heroId: resolvedHeroId,
      eventType: input.eventType,
      title: input.title,
      description: input.description ?? null,
      towerFrom: input.towerFrom ?? null,
      towerTo: input.towerTo ?? null,
      waypointId: input.waypointId ?? null,
      waypointTitle: input.waypointTitle ?? null,
      waypointStage: input.waypointStage ?? null,
      taskId: input.taskId ?? null,
      taskTitle: input.taskTitle ?? null,
      achievementId: input.achievementId ?? null,
      sourceApp: input.sourceApp || 'lemon-heroes',
      externalEventId: input.externalEventId ?? null,
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString(),
    };

    this.memoryPathwayEvents.unshift(record);
    try {
      await this.db.query(
        `
          INSERT INTO hero_pathway_events (
            id, hero_id, event_type, title, description,
            tower_from, tower_to, waypoint_id, waypoint_title, waypoint_stage,
            task_id, task_title, achievement_id, source_app, external_event_id,
            metadata, created_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15,
            $16::jsonb, $17::timestamptz
          )
          ON CONFLICT (hero_id, external_event_id) WHERE external_event_id IS NOT NULL DO NOTHING
        `,
        [
          record.id,
          record.heroId,
          record.eventType,
          record.title,
          record.description,
          record.towerFrom,
          record.towerTo,
          record.waypointId,
          record.waypointTitle,
          record.waypointStage,
          record.taskId,
          record.taskTitle,
          record.achievementId,
          record.sourceApp,
          record.externalEventId,
          JSON.stringify(record.metadata),
          record.createdAt,
        ],
      );
    } catch {
      // Memory fallback updated
    }
    return record;
  }

  async getHeroPathway(idOrHandle: string): Promise<HeroPathwayEventDto[]> {
    const hero = await this.heroesService.findOne(idOrHandle);
    try {
      const { rows } = await this.db.query<any>(
        `
          SELECT
            id,
            hero_id AS "heroId",
            event_type AS "eventType",
            title,
            description,
            tower_from AS "towerFrom",
            tower_to AS "towerTo",
            waypoint_id AS "waypointId",
            waypoint_title AS "waypointTitle",
            waypoint_stage AS "waypointStage",
            task_id AS "taskId",
            task_title AS "taskTitle",
            achievement_id AS "achievementId",
            source_app AS "sourceApp",
            external_event_id AS "externalEventId",
            COALESCE(metadata, '{}'::jsonb) AS metadata,
            created_at AS "createdAt"
          FROM hero_pathway_events
          WHERE hero_id = $1
          ORDER BY created_at DESC
          LIMIT 100
        `,
        [hero.id],
      );
      if (rows.length > 0) {
        return rows.map((r) => ({
          ...r,
          createdAt: new Date(r.createdAt).toISOString(),
        }));
      }
    } catch {
      // Fallback below
    }
    return this.memoryPathwayEvents.filter((e) => e.heroId === hero.id);
  }

  async toggleReaction(
    postId: string,
    dto: ReactHeroPostDto,
    caller?: HeroCallerContext,
  ): Promise<{ reacted: boolean; post: HeroPostDto }> {
    await this.getPost(postId);
    const reactor = await this.heroesService.findOne(dto.reactorHeroId);
    this.heroesService.assertCanMutateHero(reactor, caller);
    const emoji = dto.emoji?.trim() || '❤️';

    let reacted = true;
    try {
      const existing = await this.db.query<{ id: string }>(
        `SELECT id FROM hero_post_reactions WHERE post_id = $1 AND reactor_hero_id = $2 AND emoji = $3 LIMIT 1`,
        [postId, reactor.id, emoji],
      );
      if (existing.rows[0]) {
        await this.db.query(`DELETE FROM hero_post_reactions WHERE id = $1`, [existing.rows[0].id]);
        reacted = false;
      } else {
        await this.db.query(
          `
            INSERT INTO hero_post_reactions (id, post_id, reactor_hero_id, emoji, author_profile_id)
            VALUES ($1, $2, $3, $4, $5::uuid)
          `,
          [`react-${crypto.randomUUID().slice(0, 12)}`, postId, reactor.id, emoji, caller?.profileId ?? null],
        );
        reacted = true;
      }
    } catch {
      const key = `${postId}::${reactor.id}::${emoji}`;
      if (this.memoryReactions.has(key)) {
        this.memoryReactions.delete(key);
        reacted = false;
      } else {
        this.memoryReactions.set(key, {
          id: `react-${crypto.randomUUID().slice(0, 12)}`,
          postId,
          reactorHeroId: reactor.id,
          emoji,
          authorProfileId: caller?.profileId ?? null,
          createdAt: new Date().toISOString(),
        });
        reacted = true;
      }
    }

    const post = await this.getPost(postId);
    return { reacted, post };
  }

  async getRelations(idOrHandle: string): Promise<{
    heroId: string;
    outgoing: HeroRelationDto[];
    incoming: HeroRelationDto[];
    followersCount: number;
    followingCount: number;
  }> {
    const hero = await this.heroesService.findOne(idOrHandle);
    const allHeroes = await this.heroesService.findAll();
    const heroMap = new Map(allHeroes.map((h) => [h.id, h]));

    let allRelations: HeroRelationDto[];
    try {
      const { rows } = await this.db.query<any>(
        `
          SELECT
            id,
            source_hero_id AS "sourceHeroId",
            target_hero_id AS "targetHeroId",
            relation_type::text AS "relationType",
            note,
            created_by_profile_id::text AS "createdByProfileId",
            created_at AS "createdAt"
          FROM hero_relations
          WHERE source_hero_id = $1 OR target_hero_id = $1
          ORDER BY created_at DESC
        `,
        [hero.id],
      );
      allRelations = rows.map((r) => ({
        ...r,
        createdAt: new Date(r.createdAt).toISOString(),
      }));
    } catch {
      allRelations = Array.from(this.memoryRelations.values()).filter(
        (r) => r.sourceHeroId === hero.id || r.targetHeroId === hero.id,
      );
    }

    const hydrate = (rel: HeroRelationDto): HeroRelationDto => {
      const src = heroMap.get(rel.sourceHeroId);
      const tgt = heroMap.get(rel.targetHeroId);
      return {
        ...rel,
        sourceHeroName: src?.name,
        sourceHeroAvatarIcon: src?.avatarIcon,
        sourceHeroAvatarImageUrl: src?.avatarImageUrl ?? null,
        targetHeroName: tgt?.name,
        targetHeroAvatarIcon: tgt?.avatarIcon,
        targetHeroAvatarImageUrl: tgt?.avatarImageUrl ?? null,
      };
    };

    const outgoing = allRelations.filter((r) => r.sourceHeroId === hero.id).map(hydrate);
    const incoming = allRelations.filter((r) => r.targetHeroId === hero.id).map(hydrate);

    return {
      heroId: hero.id,
      outgoing,
      incoming,
      followersCount: incoming.length,
      followingCount: outgoing.length,
    };
  }

  async upsertRelation(
    sourceIdOrHandle: string,
    dto: CreateHeroRelationDto,
    caller?: HeroCallerContext,
  ): Promise<HeroRelationDto> {
    const source = await this.heroesService.findOne(sourceIdOrHandle);
    this.heroesService.assertCanMutateHero(source, caller);
    const target = await this.heroesService.findOne(dto.targetHeroId);
    if (source.id === target.id) {
      throw new BadRequestException('Герой не может добавить в связи самого себя.');
    }

    const relationType = (
      VALID_RELATION_SET.has((dto.relationType || '').toUpperCase())
        ? dto.relationType!.toUpperCase()
        : 'FOLLOW'
    ) as HeroRelationType;
    const id = `rel-${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();

    const record: HeroRelationDto = {
      id,
      sourceHeroId: source.id,
      sourceHeroName: source.name,
      sourceHeroAvatarIcon: source.avatarIcon,
      sourceHeroAvatarImageUrl: source.avatarImageUrl ?? null,
      targetHeroId: target.id,
      targetHeroName: target.name,
      targetHeroAvatarIcon: target.avatarIcon,
      targetHeroAvatarImageUrl: target.avatarImageUrl ?? null,
      relationType,
      note: dto.note?.trim() || null,
      createdByProfileId: caller?.profileId ?? null,
      createdAt: now,
    };

    const memKey = `${source.id}::${target.id}::${relationType}`;
    this.memoryRelations.set(memKey, record);

    try {
      const { rows } = await this.db.query<any>(
        `
          INSERT INTO hero_relations (id, source_hero_id, target_hero_id, relation_type, note, created_by_profile_id)
          VALUES ($1, $2, $3, $4::"HeroRelationType", $5, $6::uuid)
          ON CONFLICT (source_hero_id, target_hero_id, relation_type) DO UPDATE SET
            note = COALESCE(EXCLUDED.note, hero_relations.note)
          RETURNING id, created_at AS "createdAt"
        `,
        [id, source.id, target.id, relationType, record.note, record.createdByProfileId],
      );
      if (rows[0]) {
        record.id = rows[0].id;
        record.createdAt = new Date(rows[0].createdAt).toISOString();
      }
    } catch {
      // Memory fallback updated
    }

    return record;
  }

  async removeRelation(
    sourceIdOrHandle: string,
    targetIdOrHandle: string,
    relationType?: string,
    caller?: HeroCallerContext,
  ): Promise<{ removed: boolean }> {
    const source = await this.heroesService.findOne(sourceIdOrHandle);
    this.heroesService.assertCanMutateHero(source, caller);
    const target = await this.heroesService.findOne(targetIdOrHandle);
    const cleanType = relationType?.trim().toUpperCase();

    for (const [k, v] of this.memoryRelations.entries()) {
      if (
        v.sourceHeroId === source.id &&
        v.targetHeroId === target.id &&
        (!cleanType || v.relationType === cleanType)
      ) {
        this.memoryRelations.delete(k);
      }
    }

    try {
      if (cleanType && VALID_RELATION_SET.has(cleanType)) {
        await this.db.query(
          `DELETE FROM hero_relations WHERE source_hero_id = $1 AND target_hero_id = $2 AND relation_type = $3::"HeroRelationType"`,
          [source.id, target.id, cleanType],
        );
      } else {
        await this.db.query(
          `DELETE FROM hero_relations WHERE source_hero_id = $1 AND target_hero_id = $2`,
          [source.id, target.id],
        );
      }
    } catch {
      // Memory fallback updated
    }

    return { removed: true };
  }
}
