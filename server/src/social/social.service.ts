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
  HeroMediaAttachmentDto,
  HeroPostDto,
  HeroPostReactionSummaryDto,
  HeroRelationDto,
  HeroRelationType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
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
  vectorTag?: string;
  search?: string;
  limit?: number;
  offset?: number;
  includeReplies?: boolean;
}

interface RawPostRecord {
  id: string;
  heroId: string;
  coHeroId: string | null;
  authorProfileId: string | null;
  parentPostId: string | null;
  postType: 'thought' | 'action' | 'proposal' | 'dialogue';
  intent: ShowcaseAssetIntent;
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

  constructor(
    private readonly db: DatabaseService,
    private readonly heroesService: HeroesService,
    private readonly mediaSeasons: MediaSeasonsService,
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
          post_type, intent, tower, title, text, mood_emoji, vector_tag,
          tags, media_attachments, card_id, is_pinned,
          seasons_note_id, seasons_feed_slug, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4::uuid, $5,
          $6, $7, $8, $9, $10, $11, $12,
          $13, $14::jsonb, $15, $16,
          $17, $18, $19::timestamptz, $20::timestamptz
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

    const mediaAttachments: HeroMediaAttachmentDto[] =
      Array.isArray(dto.mediaAssetIds) && dto.mediaAssetIds.length > 0
        ? await this.mediaSeasons.resolveMediaHubAttachments(dto.mediaAssetIds, { trackUsage: false })
        : [];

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
