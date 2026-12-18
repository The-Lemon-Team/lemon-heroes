import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { computeLevelFromXp } from '@lemon/contracts';
import {
  ACTORS_SEED,
  ActorSkillCategory,
  ActorSkillDto,
  ActorSkillLevel,
  ActorTaskMatchDto,
  ArenaAccentColor,
  ArenaActorCategory,
  ArenaTower,
  filterHeroCards,
  getGuildRankLabel,
  GuildRank,
  HeroCardProfileDto,
  HeroLevelSummaryDto,
  HeroLifecycleStatus,
  HeroOffboardingSummaryDto,
  HeroPhraseItemDto,
  HeroPhraseKind,
  HeroSampleVoicesDto,
  HeroSpecialization,
  HeroWorkMode,
  isValidGuildRank,
  ListHeroesQuery,
  matchHeroesForTask,
  normalizeGuildRank,
  normalizeHeroSpecialization,
  normalizeHeroWorkMode,
  normalizeSecondarySpecializations,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import {
  CreateHeroDto,
  MatchActorsForTaskDto,
  UpdateHeroDto,
  UpsertActorSkillDto,
  VALID_ACCENT_COLORS,
  VALID_ACTOR_CATEGORIES,
  VALID_SKILL_CATEGORIES,
  VALID_TOWERS,
} from './heroes.dto';

const VALID_SKILL_CATEGORY_SET = new Set<string>(VALID_SKILL_CATEGORIES);
const VALID_ACCENT_SET = new Set<string>(VALID_ACCENT_COLORS);
const VALID_CATEGORY_SET = new Set<string>(VALID_ACTOR_CATEGORIES);
const VALID_TOWER_SET = new Set<string>(VALID_TOWERS);
const VALID_PHRASE_KINDS = new Set<HeroPhraseKind>(['paradox', 'quote', 'support', 'counter']);
const SEED_BY_ID = new Map(ACTORS_SEED.map((a) => [a.id, a]));

function normalizeSampleVoices(
  raw: Record<string, any> | undefined,
  fallback?: HeroSampleVoicesDto,
): HeroSampleVoicesDto {
  const baseSupport = String(raw?.support ?? fallback?.support ?? '');
  const baseCounter = String(raw?.counter ?? fallback?.counter ?? '');
  const baseParadox = String(raw?.paradox ?? fallback?.paradox ?? '');

  if (Array.isArray(raw?.phrases)) {
    const phrases: HeroPhraseItemDto[] = raw.phrases
      .map((item: any, idx: number) => {
        const text = String(item?.text ?? '').trim();
        if (!text) return null;
        const kind: HeroPhraseKind = VALID_PHRASE_KINDS.has(item?.kind) ? item.kind : 'paradox';
        const label = typeof item?.label === 'string' && item.label.trim() ? item.label.trim() : undefined;
        return {
          id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `phrase-${idx + 1}`,
          kind,
          ...(label ? { label } : {}),
          text,
        };
      })
      .filter((p): p is HeroPhraseItemDto => p !== null);

    const firstByKind = (k: HeroPhraseKind) => phrases.find((p) => p.kind === k)?.text;
    return {
      support: firstByKind('support') ?? baseSupport,
      counter: firstByKind('counter') ?? baseCounter,
      paradox: firstByKind('paradox') ?? phrases[0]?.text ?? baseParadox,
      phrases,
    };
  }

  return {
    support: baseSupport,
    counter: baseCounter,
    paradox: baseParadox,
  };
}

export interface HeroCallerContext {
  profileId?: string;
  isAdmin?: boolean;
}

@Injectable()
export class HeroesService implements OnModuleInit {
  private readonly logger = new Logger(HeroesService.name);
  private readonly spaceApiUrl = (
    process.env.LEMON_SPACE_API_URL || 'http://127.0.0.1:3040/api/space'
  ).replace(/\/+$/, '');
  private readonly economyApiUrl = (
    process.env.LEMON_ECONOMY_URL || 'http://127.0.0.1:3020'
  ).replace(/\/+$/, '');
  private spaceLevelsCache: { at: number; map: Record<string, HeroLevelSummaryDto> } | null = null;
  private readonly memoryHeroes = new Map<string, HeroCardProfileDto>(
    ACTORS_SEED.map((a) => [
      a.id,
      {
        ...structuredClone(a),
        visibility: 'PUBLIC',
        isCanonical: true,
      },
    ]),
  );

  constructor(
    private readonly db: DatabaseService,
    @Optional() private readonly bus?: HeroesBusService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.bus?.events$('lemon.lemon-space.>').subscribe((env) => {
      if (
        (env.domain === 'hero' && env.event === 'leveled_up') ||
        (env.domain === 'reward' && env.event === 'issued') ||
        env.domain === 'achievement'
      ) {
        this.spaceLevelsCache = null;
      }
    });
    try {
      await this.db.ensureSchema();
      await this.seedCanonicalHeroes();
    } catch (err) {
      this.logger.warn(
        `Heroes DB seed skipped (PostgreSQL offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async seedCanonicalHeroes(): Promise<void> {
    for (const actor of ACTORS_SEED) {
      await this.db.query(
        `
          INSERT INTO heroes (
            id, handle, flow_id, owner_profile_id, name, title, category, category_label,
            avatar_icon, avatar_image_url, accent_color, rank_label, guild_rank, quote, paradox_philosophy,
            favorite_desire, affinities, skills, sample_voices,
            tower, specialization, secondary_specializations, work_mode,
            engineering_role, everyday_role, work_conditions,
            is_lead, is_canonical, visibility
          ) VALUES (
            $1, $2, $3, $4::uuid, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14, $15,
            $16, $17, $18::jsonb, $19::jsonb,
            $20, $21, $22, $23,
            $24, $25, $26,
            $27, TRUE, 'PUBLIC'
          )
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            category_label = EXCLUDED.category_label,
            avatar_icon = EXCLUDED.avatar_icon,
            avatar_image_url = CASE
              WHEN heroes.avatar_image_url IS NULL
                OR heroes.avatar_image_url = ''
                OR heroes.avatar_image_url = '/avatars/alisa.png'
                OR (
                  heroes.id = 'actor-ansy'
                  AND (
                    heroes.avatar_image_url LIKE '%51f030f4-50ba-43e2-b391-76e8685f6fcf%'
                    OR heroes.avatar_image_url LIKE '%c9a31037-a4f4-4934-bc59-73c585c35217%'
                  )
                )
              THEN EXCLUDED.avatar_image_url
              ELSE heroes.avatar_image_url
            END,
            affinities = EXCLUDED.affinities,
            tower = COALESCE(heroes.tower, EXCLUDED.tower),
            specialization = CASE
              WHEN heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%')
              THEN EXCLUDED.specialization
              ELSE COALESCE(heroes.specialization, EXCLUDED.specialization)
            END,
            secondary_specializations = CASE
              WHEN heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%')
                OR array_length(heroes.secondary_specializations, 1) IS NULL
              THEN EXCLUDED.secondary_specializations
              ELSE heroes.secondary_specializations
            END,
            work_mode = COALESCE(heroes.work_mode, EXCLUDED.work_mode),
            guild_rank = CASE
              WHEN heroes.guild_rank IS NULL OR heroes.guild_rank = ''
                OR (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.rank_label = 'Вдохновитель')
                OR (heroes.id = 'actor-ansy' AND heroes.rank_label = 'Житель Cyber City')
              THEN EXCLUDED.guild_rank
              ELSE heroes.guild_rank
            END,
            rank_label = CASE
              WHEN heroes.guild_rank IS NULL OR heroes.guild_rank = ''
                OR (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.rank_label = 'Вдохновитель')
                OR (heroes.id = 'actor-ansy' AND heroes.rank_label = 'Житель Cyber City')
              THEN EXCLUDED.rank_label
              ELSE heroes.rank_label
            END,
            is_lead = CASE
              WHEN heroes.guild_rank IS NULL OR heroes.guild_rank = ''
                OR (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.rank_label = 'Вдохновитель')
                OR (heroes.id = 'actor-ansy' AND heroes.rank_label = 'Житель Cyber City')
              THEN EXCLUDED.is_lead
              ELSE heroes.is_lead
            END,
            quote = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
              THEN EXCLUDED.quote
              ELSE heroes.quote
            END,
            paradox_philosophy = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
              THEN EXCLUDED.paradox_philosophy
              ELSE heroes.paradox_philosophy
            END,
            favorite_desire = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
              THEN EXCLUDED.favorite_desire
              ELSE heroes.favorite_desire
            END,
            engineering_role = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
              THEN EXCLUDED.engineering_role
              ELSE COALESCE(heroes.engineering_role, EXCLUDED.engineering_role)
            END,
            everyday_role = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
              THEN EXCLUDED.everyday_role
              ELSE COALESCE(heroes.everyday_role, EXCLUDED.everyday_role)
            END,
            work_conditions = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
                OR array_length(heroes.work_conditions, 1) IS NULL
              THEN EXCLUDED.work_conditions
              ELSE heroes.work_conditions
            END,
            sample_voices = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.paradox_philosophy LIKE '%кепка и джоггеры%'))
              THEN EXCLUDED.sample_voices
              ELSE heroes.sample_voices
            END,
            skills = CASE
              WHEN (heroes.id = 'actor-easy' AND heroes.rank_label = 'Архитектор Воздуха')
                OR (heroes.id = 'actor-yunosha' AND heroes.quote = 'Хороший вайб в посте — это не просто строчка. Это искра для проекта, который мы соберём вместе с командой!')
                OR (heroes.id = 'actor-yunosha' AND jsonb_array_length(COALESCE(heroes.skills, '[]'::jsonb)) < 5)
                OR (heroes.id = 'actor-ansy' AND (heroes.paradox_philosophy LIKE 'Искусство связей, карандаш с листовкой%' OR heroes.skills::text LIKE '%connections-outreach%'))
                OR (heroes.id = 'actor-alexey' AND (heroes.favorite_desire = 'Выпить пива и посмотреть фильм' OR heroes.skills::text LIKE '%vibe-curation%'))
                OR jsonb_array_length(COALESCE(heroes.skills, '[]'::jsonb)) = 0
              THEN EXCLUDED.skills
              ELSE heroes.skills
            END,
            is_canonical = TRUE
        `,
        [
          actor.id,
          actor.handle,
          actor.flowId,
          actor.ownerProfileId ?? null,
          actor.name,
          actor.title,
          actor.category,
          actor.categoryLabel,
          actor.avatarIcon,
          actor.avatarImageUrl ?? null,
          actor.accentColor,
          actor.rankLabel,
          actor.guildRank,
          actor.quote,
          actor.paradoxPhilosophy,
          actor.favoriteDesire,
          actor.affinities,
          JSON.stringify(actor.skills ?? []),
          JSON.stringify(actor.sampleVoices),
          actor.tower ?? null,
          actor.specialization ?? null,
          actor.secondarySpecializations ?? [],
          actor.workMode ?? null,
          actor.engineeringRole ?? null,
          actor.everydayRole ?? null,
          actor.workConditions ?? [],
          actor.guildRank === 'MASTER',
        ],
      );
    }

    // One-time cleanup: remove legacy inline examples from Юноша's composition skill title (examples now live in Portfolio)
    try {
      const { rows } = await this.db.query<{ skills: any }>(
        `SELECT skills FROM heroes WHERE id = 'actor-yunosha'`,
      );
      if (rows[0] && Array.isArray(rows[0].skills)) {
        let changed = false;
        const nextSkills = rows[0].skills.map((s: any) => {
          if (
            s?.id === 'visual-composition-alchemy' &&
            typeof s.name === 'string' &&
            s.name.includes('Колоссальная голова')
          ) {
            changed = true;
            return {
              ...s,
              name: 'Композиция в фото',
              description:
                'Строит выразительные визуальные композиции и цветовые решения внутри кадра: от монументального портрета до многоплановой городской сцены.',
            };
          }
          return s;
        });
        if (changed) {
          await this.db.query(
            `UPDATE heroes SET skills = $2::jsonb, updated_at = NOW() WHERE id = $1`,
            ['actor-yunosha', JSON.stringify(nextSkills)],
          );
        }
      }
    } catch {
      // Non-critical seed normalization
    }
  }

  private mapRowToHero(row: any): HeroCardProfileDto {
    const seed = SEED_BY_ID.get(row.id);
    const sampleVoices = (
      row.sampleVoices && typeof row.sampleVoices === 'object' ? row.sampleVoices : {}
    ) as Record<string, any>;
    const guildRank = normalizeGuildRank(
      row.guildRank ?? seed?.guildRank,
      Boolean(row.isLead ?? seed?.isLead),
      seed ? seed.guildRank : 'INITIATE',
    );

    return {
      id: row.id,
      handle: row.handle,
      flowId: row.flowId || seed?.flowId || `flow-${row.id}`,
      ownerProfileId: row.ownerProfileId ?? seed?.ownerProfileId ?? null,
      name: row.name,
      title: row.title,
      category: (row.category || seed?.category || 'HUMAN') as ArenaActorCategory,
      categoryLabel: row.categoryLabel || seed?.categoryLabel || '',
      avatarIcon: row.avatarIcon || seed?.avatarIcon || 'person',
      avatarImageUrl: row.avatarImageUrl ?? seed?.avatarImageUrl ?? null,
      accentColor: (row.accentColor || seed?.accentColor || 'amber') as ArenaAccentColor,
      guildRank,
      rankLabel: getGuildRankLabel(guildRank),
      quote: row.quote || seed?.quote || '',
      paradoxPhilosophy: row.paradoxPhilosophy || seed?.paradoxPhilosophy || '',
      favoriteDesire: row.favoriteDesire || seed?.favoriteDesire || '',
      affinities: Array.isArray(row.affinities) ? row.affinities : seed?.affinities || [],
      skills:
        Array.isArray(row.skills) && row.skills.length > 0 ? row.skills : seed?.skills ?? [],
      ...(row.tower || seed?.tower ? { tower: (row.tower || seed?.tower) as ArenaTower } : {}),
      ...(normalizeHeroSpecialization(row.specialization) ?? seed?.specialization
        ? {
            specialization:
              normalizeHeroSpecialization(row.specialization) ?? seed?.specialization,
          }
        : {}),
      ...(Array.isArray(row.secondarySpecializations) && row.secondarySpecializations.length > 0
        ? {
            secondarySpecializations: normalizeSecondarySpecializations(
              row.secondarySpecializations,
              normalizeHeroSpecialization(row.specialization) ?? seed?.specialization,
            ),
          }
        : seed?.secondarySpecializations?.length
          ? { secondarySpecializations: seed.secondarySpecializations }
          : {}),
      ...(normalizeHeroWorkMode(row.workMode) ?? seed?.workMode
        ? { workMode: normalizeHeroWorkMode(row.workMode) ?? seed?.workMode }
        : {}),
      ...(row.engineeringRole || seed?.engineeringRole
        ? { engineeringRole: row.engineeringRole || seed?.engineeringRole }
        : {}),
      ...(row.everydayRole || seed?.everydayRole
        ? { everydayRole: row.everydayRole || seed?.everydayRole }
        : {}),
      ...(Array.isArray(row.workConditions) && row.workConditions.length > 0
        ? { workConditions: row.workConditions }
        : seed?.workConditions
          ? { workConditions: seed.workConditions }
          : {}),
      status: (row.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE') as HeroLifecycleStatus,
      archivedAt: row.archivedAt ? new Date(row.archivedAt).toISOString() : null,
      archivedReason: row.archivedReason ?? null,
      sampleVoices: normalizeSampleVoices(sampleVoices, seed?.sampleVoices),
      isLead: guildRank === 'MASTER',
      era: row.era ?? null,
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      isCanonical: Boolean(row.isCanonical ?? seed),
      ...(row.createdAt ? { createdAt: new Date(row.createdAt).toISOString() } : {}),
      ...(row.updatedAt ? { updatedAt: new Date(row.updatedAt).toISOString() } : {}),
    };
  }

  assertCanMutateHero(hero: HeroCardProfileDto, caller?: HeroCallerContext): void {
    if (hero.visibility !== 'PRIVATE' || !hero.ownerProfileId) {
      return;
    }
    if (caller?.isAdmin) return;
    if (caller?.profileId && caller.profileId === hero.ownerProfileId) return;
    throw new ForbiddenException(
      `Приватный герой '${hero.name}' доступен для редактирования только владельцу или администратору.`,
    );
  }

  private async fetchSpaceLevels(): Promise<Record<string, HeroLevelSummaryDto>> {
    const now = Date.now();
    if (this.spaceLevelsCache && now - this.spaceLevelsCache.at < 5000) {
      return this.spaceLevelsCache.map;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    try {
      const res = await fetch(`${this.spaceApiUrl}/heroes/levels`, { signal: ctrl.signal });
      if (!res.ok) return this.spaceLevelsCache?.map ?? {};
      const raw = (await res.json()) as Record<string, HeroLevelSummaryDto>;
      const normalized: Record<string, HeroLevelSummaryDto> = {};
      for (const [k, v] of Object.entries(raw || {})) {
        if (v && typeof v.level === 'number') {
          normalized[k.toLowerCase()] = v;
        }
      }
      this.spaceLevelsCache = { at: now, map: normalized };
      return normalized;
    } catch {
      return this.spaceLevelsCache?.map ?? {};
    } finally {
      clearTimeout(timer);
    }
  }

  private enrichHeroWithLevel(
    hero: HeroCardProfileDto,
    levels: Record<string, HeroLevelSummaryDto>,
  ): HeroCardProfileDto {
    const prog = levels[hero.id.toLowerCase()] ?? computeLevelFromXp(0);
    return {
      ...hero,
      level: prog.level,
      totalXp: prog.totalXp,
      progression: prog,
    };
  }

  async findAll(query: ListHeroesQuery = {}): Promise<HeroCardProfileDto[]> {
    let cards: HeroCardProfileDto[];
    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id, handle, flow_id AS "flowId", owner_profile_id::text AS "ownerProfileId",
            name, title, category, category_label AS "categoryLabel",
            avatar_icon AS "avatarIcon", avatar_image_url AS "avatarImageUrl",
            accent_color AS "accentColor", rank_label AS "rankLabel", guild_rank AS "guildRank",
            quote, paradox_philosophy AS "paradoxPhilosophy", favorite_desire AS "favoriteDesire",
            COALESCE(affinities, '{}'::text[]) AS affinities,
            COALESCE(skills, '[]'::jsonb) AS skills,
            sample_voices AS "sampleVoices",
            tower, specialization,
            COALESCE(secondary_specializations, '{}'::text[]) AS "secondarySpecializations",
            work_mode AS "workMode",
            engineering_role AS "engineeringRole", everyday_role AS "everydayRole",
            COALESCE(work_conditions, '{}'::text[]) AS "workConditions",
            era, visibility, is_lead AS "isLead", is_canonical AS "isCanonical",
            COALESCE(status, 'ACTIVE') AS status, archived_at AS "archivedAt", archived_reason AS "archivedReason",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM heroes
          ORDER BY is_lead DESC, is_canonical DESC, created_at ASC, name ASC
        `,
      );
      cards =
        rows.length > 0
          ? rows.map((row) => this.mapRowToHero(row))
          : Array.from(this.memoryHeroes.values());
    } catch {
      cards = Array.from(this.memoryHeroes.values());
    }
    const statusFilter = (query.status || '').toString().trim().toUpperCase();
    const statusFiltered = cards.filter((h) => {
      const st = h.status ?? 'ACTIVE';
      if (statusFilter === 'ALL' || (query.includeArchived && !statusFilter)) return true;
      if (statusFilter === 'ARCHIVED') return st === 'ARCHIVED';
      return st !== 'ARCHIVED';
    });
    const filtered = filterHeroCards(statusFiltered, query) as HeroCardProfileDto[];
    const levels = await this.fetchSpaceLevels();
    return filtered.map((h) => this.enrichHeroWithLevel(h, levels));
  }

  async findOne(idOrHandle: string): Promise<HeroCardProfileDto> {
    const clean = (idOrHandle || '').trim();
    if (!clean) {
      throw new NotFoundException('Идентификатор героя обязателен.');
    }

    let found: HeroCardProfileDto | null = null;
    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id, handle, flow_id AS "flowId", owner_profile_id::text AS "ownerProfileId",
            name, title, category, category_label AS "categoryLabel",
            avatar_icon AS "avatarIcon", avatar_image_url AS "avatarImageUrl",
            accent_color AS "accentColor", rank_label AS "rankLabel", guild_rank AS "guildRank",
            quote, paradox_philosophy AS "paradoxPhilosophy", favorite_desire AS "favoriteDesire",
            COALESCE(affinities, '{}'::text[]) AS affinities,
            COALESCE(skills, '[]'::jsonb) AS skills,
            sample_voices AS "sampleVoices",
            tower, specialization,
            COALESCE(secondary_specializations, '{}'::text[]) AS "secondarySpecializations",
            work_mode AS "workMode",
            engineering_role AS "engineeringRole", everyday_role AS "everydayRole",
            COALESCE(work_conditions, '{}'::text[]) AS "workConditions",
            era, visibility, is_lead AS "isLead", is_canonical AS "isCanonical",
            COALESCE(status, 'ACTIVE') AS status, archived_at AS "archivedAt", archived_reason AS "archivedReason",
            created_at AS "createdAt", updated_at AS "updatedAt"
          FROM heroes
          WHERE id = $1 OR LOWER(handle) = LOWER($1)
          LIMIT 1
        `,
        [clean],
      );
      if (rows[0]) {
        found = this.mapRowToHero(rows[0]);
      }
    } catch {
      // Fallback to memory below
    }

    if (!found) {
      const lower = clean.toLowerCase();
      for (const hero of this.memoryHeroes.values()) {
        if (hero.id === clean || hero.handle.toLowerCase() === lower) {
          found = structuredClone(hero);
          break;
        }
      }
    }
    if (!found) {
      throw new NotFoundException(`Герой '${clean}' не найден.`);
    }
    const levels = await this.fetchSpaceLevels();
    return this.enrichHeroWithLevel(found, levels);
  }

  async createHero(dto: CreateHeroDto, caller?: HeroCallerContext): Promise<HeroCardProfileDto> {
    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Имя героя (name) обязательно.');
    }

    const slugBase = (dto.handle?.trim() || name)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const handle = slugBase || `hero_${Date.now()}`;
    const id =
      dto.id?.trim() ||
      `actor-${handle.replace(/_/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;

    const category = (
      VALID_CATEGORY_SET.has((dto.category || '').toUpperCase())
        ? dto.category!.toUpperCase()
        : 'CYBER'
    ) as ArenaActorCategory;
    const accentColor = (
      VALID_ACCENT_SET.has((dto.accentColor || '').toLowerCase())
        ? dto.accentColor!.toLowerCase()
        : 'violet'
    ) as ArenaAccentColor;
    const tower = dto.tower && VALID_TOWER_SET.has(dto.tower.toUpperCase())
      ? (dto.tower.toUpperCase() as ArenaTower)
      : undefined;

    const specialization = normalizeHeroSpecialization(dto.specialization) ?? undefined;
    const secondarySpecializations = normalizeSecondarySpecializations(
      dto.secondarySpecializations,
      specialization,
    );
    const workMode = normalizeHeroWorkMode(dto.workMode) ?? undefined;

    const guildRank: GuildRank =
      dto.guildRank !== undefined && isValidGuildRank(dto.guildRank) && caller?.isAdmin
        ? (dto.guildRank.trim().toUpperCase() as GuildRank)
        : 'INITIATE';

    const now = new Date().toISOString();
    const record: HeroCardProfileDto = {
      id,
      handle,
      flowId: `flow-${id}`,
      ownerProfileId: caller?.profileId ?? null,
      name,
      title: dto.title?.trim() || 'Новый герой Lemon Heroes',
      category,
      categoryLabel: dto.categoryLabel?.trim() || `${category} · Сообщество`,
      avatarIcon: dto.avatarIcon?.trim() || 'alisa',
      avatarImageUrl: dto.avatarImageUrl?.trim() || null,
      accentColor,
      guildRank,
      rankLabel: getGuildRankLabel(guildRank),
      quote: dto.quote?.trim() || `${name} выходит на связь в ленте героев!`,
      paradoxPhilosophy:
        dto.paradoxPhilosophy?.trim() || 'Живой диалог и сотворчество важнее шаблонов.',
      favoriteDesire: dto.favoriteDesire?.trim() || 'Делиться идеями и собирать артефакты',
      affinities: Array.isArray(dto.affinities)
        ? dto.affinities.map((t) => String(t).trim()).filter(Boolean)
        : [],
      skills: [],
      ...(tower ? { tower } : {}),
      ...(specialization ? { specialization } : {}),
      ...(secondarySpecializations.length > 0 ? { secondarySpecializations } : {}),
      ...(workMode ? { workMode } : {}),
      ...(dto.engineeringRole?.trim() ? { engineeringRole: dto.engineeringRole.trim() } : {}),
      ...(dto.everydayRole?.trim() ? { everydayRole: dto.everydayRole.trim() } : {}),
      ...(Array.isArray(dto.workConditions) ? { workConditions: dto.workConditions } : {}),
      sampleVoices: normalizeSampleVoices(dto.sampleVoices, {
        support: `Отличная идея — ${name} в деле!`,
        counter: `Давайте взглянем под другим углом.`,
        paradox: `Иногда лучший ход — сместить перспективу.`,
      }),
      isLead: guildRank === 'MASTER',
      era: dto.era?.trim() || null,
      visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      isCanonical: false,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryHeroes.set(record.id, structuredClone(record));
    try {
      await this.db.ensureSchema();
      await this.db.query(
        `
          INSERT INTO heroes (
            id, handle, flow_id, owner_profile_id, name, title, category, category_label,
            avatar_icon, avatar_image_url, accent_color, rank_label, guild_rank, quote, paradox_philosophy,
            favorite_desire, affinities, skills, sample_voices,
            tower, specialization, secondary_specializations, work_mode,
            engineering_role, everyday_role, work_conditions,
            era, visibility, is_lead, is_canonical
          ) VALUES (
            $1, $2, $3, $4::uuid, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14, $15,
            $16, $17, $18::jsonb, $19::jsonb,
            $20, $21, $22, $23,
            $24, $25, $26,
            $27, $28, $29, FALSE
          )
        `,
        [
          record.id,
          record.handle,
          record.flowId,
          record.ownerProfileId ?? null,
          record.name,
          record.title,
          record.category,
          record.categoryLabel,
          record.avatarIcon,
          record.avatarImageUrl ?? null,
          record.accentColor,
          record.rankLabel,
          record.guildRank,
          record.quote,
          record.paradoxPhilosophy,
          record.favoriteDesire,
          record.affinities,
          JSON.stringify(record.skills ?? []),
          JSON.stringify(record.sampleVoices),
          record.tower ?? null,
          record.specialization ?? null,
          record.secondarySpecializations ?? [],
          record.workMode ?? null,
          record.engineeringRole ?? null,
          record.everydayRole ?? null,
          record.workConditions ?? [],
          record.era ?? null,
          record.visibility ?? 'PUBLIC',
          record.isLead,
        ],
      );
    } catch {
      // Memory fallback already updated
    }

    void this.bus?.publish({
      domain: 'hero',
      event: 'created',
      dedupKey: `hero:created:${record.id}`,
      tags: ['hero', 'new-hero', ...(record.tower ? [`tower:${record.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: record.id,
        name: record.name,
        handle: record.handle,
        title: record.title,
        quote: record.quote,
        tower: record.tower ?? null,
        avatarImageUrl: record.avatarImageUrl ?? null,
      },
    });

    return record;
  }

  async assertCanChangeRank(
    target: HeroCardProfileDto,
    nextRank: GuildRank,
    caller?: HeroCallerContext,
  ): Promise<void> {
    if (nextRank === target.guildRank) return;
    if (caller?.isAdmin) return;
    if (caller?.profileId) {
      const heroes = await this.findAll();
      const ownsMaster = heroes.some(
        (h) =>
          h.ownerProfileId === caller.profileId &&
          h.guildRank === 'MASTER' &&
          (!h.tower || h.tower === target.tower),
      );
      if (ownsMaster) return;
    }
    throw new ForbiddenException(
      'Изменять звание персонажа может только Мастер башни (MASTER) или администратор.',
    );
  }

  async updateHero(
    idOrHandle: string,
    dto: UpdateHeroDto,
    caller?: HeroCallerContext,
  ): Promise<HeroCardProfileDto> {
    const existing = await this.findOne(idOrHandle);
    this.assertCanMutateHero(existing, caller);

    let nextRank: GuildRank = existing.guildRank;
    if (dto.guildRank !== undefined) {
      if (!isValidGuildRank(dto.guildRank)) {
        throw new BadRequestException(`Недопустимое звание '${String(dto.guildRank)}'.`);
      }
      nextRank = dto.guildRank.trim().toUpperCase() as GuildRank;
      await this.assertCanChangeRank(existing, nextRank, caller);
    }

    const rankComment = dto.rankComment?.trim() || '';

    const nextSpecialization: HeroSpecialization | undefined =
      dto.specialization !== undefined
        ? (normalizeHeroSpecialization(dto.specialization) ?? undefined)
        : existing.specialization;
    const nextSecondarySpecs: HeroSpecialization[] =
      dto.secondarySpecializations !== undefined
        ? normalizeSecondarySpecializations(dto.secondarySpecializations, nextSpecialization)
        : normalizeSecondarySpecializations(existing.secondarySpecializations, nextSpecialization);
    const nextWorkMode: HeroWorkMode | undefined =
      dto.workMode !== undefined
        ? (normalizeHeroWorkMode(dto.workMode) ?? undefined)
        : existing.workMode;

    const next: HeroCardProfileDto = {
      ...existing,
      ...(dto.name !== undefined ? { name: dto.name.trim() || existing.name } : {}),
      ...(dto.title !== undefined ? { title: dto.title.trim() || existing.title } : {}),
      ...(dto.category !== undefined && VALID_CATEGORY_SET.has(dto.category)
        ? { category: dto.category }
        : {}),
      ...(dto.categoryLabel !== undefined ? { categoryLabel: dto.categoryLabel.trim() } : {}),
      ...(dto.avatarIcon !== undefined ? { avatarIcon: dto.avatarIcon.trim() || existing.avatarIcon } : {}),
      ...(dto.accentColor !== undefined && VALID_ACCENT_SET.has(dto.accentColor)
        ? { accentColor: dto.accentColor }
        : {}),
      guildRank: nextRank,
      rankLabel: getGuildRankLabel(nextRank),
      isLead: nextRank === 'MASTER',
      ...(dto.quote !== undefined ? { quote: dto.quote.trim() } : {}),
      ...(dto.paradoxPhilosophy !== undefined ? { paradoxPhilosophy: dto.paradoxPhilosophy.trim() } : {}),
      ...(dto.favoriteDesire !== undefined ? { favoriteDesire: dto.favoriteDesire.trim() } : {}),
      ...(dto.affinities !== undefined ? { affinities: dto.affinities } : {}),
      ...(dto.tower !== undefined ? { tower: dto.tower ?? undefined } : {}),
      specialization: nextSpecialization,
      secondarySpecializations: nextSecondarySpecs,
      workMode: nextWorkMode,
      ...(dto.engineeringRole !== undefined ? { engineeringRole: dto.engineeringRole ?? undefined } : {}),
      ...(dto.everydayRole !== undefined ? { everydayRole: dto.everydayRole ?? undefined } : {}),
      ...(dto.workConditions !== undefined ? { workConditions: dto.workConditions } : {}),
      ...(dto.era !== undefined ? { era: dto.era ?? null } : {}),
      ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
      sampleVoices:
        dto.sampleVoices !== undefined
          ? normalizeSampleVoices(dto.sampleVoices, existing.sampleVoices)
          : existing.sampleVoices,
      updatedAt: new Date().toISOString(),
    };

    this.memoryHeroes.set(next.id, structuredClone(next));
    try {
      await this.db.query(
        `
          UPDATE heroes
          SET
            name = $2,
            title = $3,
            category = $4,
            category_label = $5,
            avatar_icon = $6,
            accent_color = $7,
            rank_label = $8,
            guild_rank = $9,
            quote = $10,
            paradox_philosophy = $11,
            favorite_desire = $12,
            affinities = $13,
            tower = $14,
            specialization = $15,
            secondary_specializations = $16,
            work_mode = $17,
            engineering_role = $18,
            everyday_role = $19,
            work_conditions = $20,
            era = $21,
            visibility = $22,
            is_lead = $23,
            sample_voices = $24::jsonb,
            updated_at = NOW()
          WHERE id = $1
        `,
        [
          next.id,
          next.name,
          next.title,
          next.category,
          next.categoryLabel,
          next.avatarIcon,
          next.accentColor,
          next.rankLabel,
          next.guildRank,
          next.quote,
          next.paradoxPhilosophy,
          next.favoriteDesire,
          next.affinities,
          next.tower ?? null,
          next.specialization ?? null,
          next.secondarySpecializations ?? [],
          next.workMode ?? null,
          next.engineeringRole ?? null,
          next.everydayRole ?? null,
          next.workConditions ?? [],
          next.era ?? null,
          next.visibility ?? 'PUBLIC',
          next.isLead,
          JSON.stringify(next.sampleVoices),
        ],
      );
    } catch {
      // Memory fallback already updated
    }

    const changedFields: string[] = [];
    const summaries: string[] = [];
    const checkField = (label: string, before: unknown, after: unknown) => {
      const a = Array.isArray(before) ? before.join(', ') : String(before ?? '');
      const b = Array.isArray(after) ? after.join(', ') : String(after ?? '');
      if (a !== b) {
        changedFields.push(label);
        if (b) summaries.push(`${label}: ${b.slice(0, 180)}`);
      }
    };

    checkField('имя', existing.name, next.name);
    checkField('описание', existing.title, next.title);
    checkField('цитата', existing.quote, next.quote);
    checkField('философия', existing.paradoxPhilosophy, next.paradoxPhilosophy);
    checkField('цель', existing.favoriteDesire, next.favoriteDesire);
    checkField('специализация', existing.specialization, next.specialization);
    checkField('смежные роли', existing.secondarySpecializations, next.secondarySpecializations);
    checkField('формат участия', existing.workMode, next.workMode);
    checkField('инженерная роль', existing.engineeringRole, next.engineeringRole);
    checkField('роль в мире', existing.everydayRole, next.everydayRole);
    checkField('эпоха', existing.era, next.era);
    checkField('теги', existing.affinities, next.affinities);
    checkField('условия', existing.workConditions, next.workConditions);

    if (existing.guildRank !== next.guildRank) {
      void this.bus?.publish({
        domain: 'hero',
        event: 'rank_changed',
        dedupKey: `hero:rank:${next.id}:${existing.guildRank}:${next.guildRank}:${Date.now()}`,
        tags: ['hero', 'rank-changed', 'chronology', ...(next.tower ? [`tower:${next.tower.toLowerCase()}`] : [])],
        payload: {
          heroId: next.id,
          name: next.name,
          tower: next.tower ?? null,
          fromRank: existing.guildRank,
          toRank: next.guildRank,
          fromRankLabel: getGuildRankLabel(existing.guildRank),
          toRankLabel: getGuildRankLabel(next.guildRank),
          comment: rankComment || null,
          changedByProfileId: caller?.profileId ?? null,
        },
      });
    }

    if ((existing.tower ?? null) !== (next.tower ?? null)) {
      const economyRelocation = await this.callUpstreamJson(
        `${this.economyApiUrl}/api/economy/accounts/${encodeURIComponent(next.id)}/relocate-tower`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromTower: existing.tower ?? null,
            toTower: next.tower ?? null,
            displayName: next.name,
            waiveFee: Boolean(dto.waiveRelocationFee),
            reason: dto.relocationReason,
          }),
        },
      );

      void this.bus?.publish({
        domain: 'hero',
        event: 'tower_changed',
        dedupKey: `hero:tower:${next.id}:${existing.tower ?? 'none'}:${next.tower ?? 'none'}:${Date.now()}`,
        tags: ['hero', 'tower-transition', ...(next.tower ? [`tower:${next.tower.toLowerCase()}`] : [])],
        payload: {
          heroId: next.id,
          name: next.name,
          fromTower: existing.tower ?? null,
          toTower: next.tower ?? null,
          feeRateApplied: economyRelocation?.feeRateApplied ?? 0,
          feeByCurrency: economyRelocation?.feeByCurrency ?? {},
          remainingByCurrency: economyRelocation?.remainingByCurrency ?? {},
        },
      });
    }

    if (changedFields.length > 0) {
      void this.bus?.publish({
        domain: 'hero',
        event: 'updated',
        dedupKey: `hero:updated:${next.id}:${Date.now()}`,
        tags: ['hero', 'description-updated', ...(next.tower ? [`tower:${next.tower.toLowerCase()}`] : [])],
        payload: {
          heroId: next.id,
          name: next.name,
          tower: next.tower ?? null,
          changedFields,
          summaries,
        },
      });
    }

    return next;
  }

  private async callUpstreamJson(url: string, init?: RequestInit): Promise<any | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async getRelocationPreview(
    idOrHandle: string,
    toTowerRaw: string,
    waiveFee = false,
  ): Promise<{
    heroId: string;
    name: string;
    fromTower: string | null;
    toTower: string;
    isInitialChoice: boolean;
    feeRateApplied: number;
    destinationTreasuryAccountId: string | null;
    currentBalances: Record<string, number>;
    feeByCurrency: Record<string, number>;
    remainingByCurrency: Record<string, number>;
    summary: string;
  }> {
    const hero = await this.findOne(idOrHandle);
    const toTower = String(toTowerRaw || '').trim().toUpperCase();
    if (!toTower || !['FIRE', 'AIR', 'EARTH', 'WATER'].includes(toTower)) {
      throw new BadRequestException(`Недопустимая целевая башня '${toTowerRaw}'. Ожидается FIRE | AIR | EARTH | WATER.`);
    }

    const fromTower: string | null = hero.tower ?? null;
    const preview = await this.callUpstreamJson(
      `${this.economyApiUrl}/api/economy/accounts/${encodeURIComponent(hero.id)}/relocate-tower`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromTower,
          toTower,
          displayName: hero.name,
          waiveFee,
          dryRun: true,
        }),
      },
    );

    const isInitialChoice = !fromTower || fromTower === 'GENESIS';
    const feeRateApplied = preview?.feeRateApplied ?? (waiveFee || isInitialChoice || fromTower === toTower ? 0 : 0.4);
    const feeByCurrency: Record<string, number> = preview?.feeByCurrency ?? {};
    const remainingByCurrency: Record<string, number> = preview?.remainingByCurrency ?? {};
    const currentBalances: Record<string, number> = preview?.currentBalances ?? {};
    const destinationTreasuryAccountId: string | null = preview?.destinationTreasuryAccountId ?? null;

    let summary: string;
    if (fromTower === toTower) {
      summary = `${hero.name} уже закреплён за башней ${toTower}.`;
    } else if (isInitialChoice) {
      summary = `Первичный выбор башни ${toTower} от Эмитента — бесплатно (0%). Все балансы сохраняются за героем.`;
    } else if (waiveFee || feeRateApplied === 0) {
      summary = `Переезд ${fromTower} → ${toTower} без взноса (амнистия переезда, 0%). Прошлый опыт и достижения остаются закреплёнными за ${fromTower}.`;
    } else {
      const feeText = Object.entries(feeByCurrency)
        .map(([c, amt]) => `${amt} ${c}`)
        .join(', ');
      summary = feeText
        ? `Переезд ${fromTower} → ${toTower}: взнос ${Math.round(feeRateApplied * 100)}% (${feeText}) уйдёт в казну ${destinationTreasuryAccountId}, остальное останется у героя. Прошлый опыт и достижения останутся за ${fromTower}.`
        : `Переезд ${fromTower} → ${toTower}: баланс героя 0, списания не будет. Прошлый опыт и достижения останутся за ${fromTower}.`;
    }

    return {
      heroId: hero.id,
      name: hero.name,
      fromTower,
      toTower,
      isInitialChoice,
      feeRateApplied,
      destinationTreasuryAccountId,
      currentBalances,
      feeByCurrency,
      remainingByCurrency,
      summary,
    };
  }

  async getOffboardingSummary(idOrHandle: string): Promise<HeroOffboardingSummaryDto> {
    const hero = await this.findOne(idOrHandle);

    let portfolioCount = 0;
    let assetsCount = 0;
    let cardsCount = 0;
    let postsCount = 0;
    try {
      const [pRes, aRes, cRes, postRes] = await Promise.all([
        this.db.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM hero_portfolio_items WHERE hero_id = $1`, [hero.id]),
        this.db.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM hero_showcase_assets WHERE hero_id = $1`, [hero.id]),
        this.db.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM hero_cards WHERE hero_id = $1`, [hero.id]),
        this.db.query<{ cnt: string }>(`SELECT COUNT(*)::text AS cnt FROM hero_posts WHERE hero_id = $1`, [hero.id]),
      ]);
      portfolioCount = Number(pRes.rows[0]?.cnt ?? 0);
      assetsCount = Number(aRes.rows[0]?.cnt ?? 0);
      cardsCount = Number(cRes.rows[0]?.cnt ?? 0);
      postsCount = Number(postRes.rows[0]?.cnt ?? 0);
    } catch {
      // DB offline fallback
    }

    const spacePath = await this.callUpstreamJson(`${this.spaceApiUrl}/heroes/${encodeURIComponent(hero.id)}/path`);
    const level = Number(spacePath?.progression?.level ?? hero.level ?? 1);
    const totalXp = Number(spacePath?.progression?.totalXp ?? hero.totalXp ?? 0);
    const rewardsCount = Number(spacePath?.summary?.rewardsCount ?? (spacePath?.rewards?.length ?? 0));
    const achievementsCount = Number(spacePath?.summary?.achievementsCount ?? (spacePath?.achievements?.length ?? 0));
    const activeZonesCount = Number(spacePath?.summary?.activeZonesCount ?? (spacePath?.activeZones?.length ?? 0));

    let economyBalances: Record<string, number> = {};
    const ecoAccounts = await this.callUpstreamJson(`${this.economyApiUrl}/api/economy/accounts`);
    const returnTreasuryAccountId =
      hero.tower && ['EARTH', 'FIRE', 'WATER', 'AIR'].includes(hero.tower)
        ? `acc:tower:${hero.tower}`
        : 'acc:emitter';
    if (Array.isArray(ecoAccounts)) {
      const matched = ecoAccounts.find(
        (a: any) => a?.ownerId === hero.id || a?.id === `acc:char:${hero.id}`,
      );
      if (matched?.balances && typeof matched.balances === 'object') {
        economyBalances = matched.balances;
      }
    }

    const hasRealWork = totalXp > 0 || rewardsCount > 0 || achievementsCount > 0 || portfolioCount > 0 || cardsCount > 0;
    const recommendedAction: 'ARCHIVE' | 'PURGE' = hasRealWork || hero.isCanonical ? 'ARCHIVE' : 'PURGE';
    const recommendationReason =
      recommendedAction === 'ARCHIVE'
        ? `У героя есть реальный вклад (${totalXp} XP, наград: ${rewardsCount}, портфолио: ${portfolioCount}) — рекомендуется перевод в «Зал Памяти» (Soft-Archive) с сохранением опыта и возвратом остатка валют в ${returnTreasuryAccountId}.`
        : 'У героя нет заработанного опыта и портфолио — можно безопасно выполнить полную очистку (Purge).';

    return {
      heroId: hero.id,
      name: hero.name,
      status: hero.status ?? 'ACTIVE',
      isCanonical: Boolean(hero.isCanonical),
      tower: hero.tower ?? null,
      level,
      totalXp,
      rewardsCount,
      achievementsCount,
      activeZonesCount,
      portfolioCount,
      assetsCount,
      cardsCount,
      postsCount,
      economyBalances,
      returnTreasuryAccountId,
      recommendedAction,
      recommendationReason,
    };
  }

  /**
   * Soft-Archive («Зал Памяти»): переводит героя в статус ARCHIVED, сохраняя весь его XP,
   * портфолио, карточки и историю задач, освобождает активные зоны в Space и возвращает
   * остаток валют в казну башни / acc:emitter через Double-Entry TRANSFER (HPB-13, HPB-15).
   */
  async archiveHero(
    idOrHandle: string,
    reason?: string | null,
    caller?: HeroCallerContext,
  ): Promise<{
    archived: boolean;
    id: string;
    status: HeroLifecycleStatus;
    archivedAt: string;
    economyReturn: any;
    spaceRetire: any;
  }> {
    const existing = await this.findOne(idOrHandle);
    this.assertCanMutateHero(existing, caller);
    if (existing.isCanonical && !caller?.isAdmin) {
      throw new ForbiddenException('Канонического героя может архивировать только администратор.');
    }

    const archivedAt = new Date().toISOString();
    const cleanReason = reason?.trim() || null;
    const updated: HeroCardProfileDto = {
      ...existing,
      status: 'ARCHIVED',
      archivedAt,
      archivedReason: cleanReason,
      updatedAt: archivedAt,
    };
    this.memoryHeroes.set(existing.id, structuredClone(updated));
    try {
      await this.db.query(
        `UPDATE heroes SET status = 'ARCHIVED', archived_at = $2::timestamptz, archived_reason = $3, updated_at = NOW() WHERE id = $1`,
        [existing.id, archivedAt, cleanReason],
      );
    } catch {
      // Memory fallback updated
    }

    const economyReturn = await this.callUpstreamJson(
      `${this.economyApiUrl}/api/economy/accounts/${encodeURIComponent(existing.id)}/return-balances`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'ARCHIVE', reason: cleanReason ?? undefined }),
      },
    );

    const spaceRetire = await this.callUpstreamJson(
      `${this.spaceApiUrl}/heroes/${encodeURIComponent(existing.id)}/retire`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cleanReason ?? undefined }),
      },
    );

    this.spaceLevelsCache = null;

    void this.bus?.publish({
      domain: 'hero',
      event: 'archived',
      dedupKey: `hero:archived:${existing.id}:${Date.now()}`,
      tags: ['hero', 'archived', 'hall-of-memory', ...(existing.tower ? [`tower:${existing.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: existing.id,
        actorId: existing.id,
        name: existing.name,
        tower: existing.tower ?? null,
        reason: cleanReason,
        archivedAt,
        economyReturn,
      },
    });

    return {
      archived: true,
      id: existing.id,
      status: 'ARCHIVED',
      archivedAt,
      economyReturn,
      spaceRetire,
    };
  }

  async restoreHero(
    idOrHandle: string,
    caller?: HeroCallerContext,
  ): Promise<HeroCardProfileDto> {
    const existing = await this.findOne(idOrHandle);
    this.assertCanMutateHero(existing, caller);

    const now = new Date().toISOString();
    const updated: HeroCardProfileDto = {
      ...existing,
      status: 'ACTIVE',
      archivedAt: null,
      archivedReason: null,
      updatedAt: now,
    };
    this.memoryHeroes.set(existing.id, structuredClone(updated));
    try {
      await this.db.query(
        `UPDATE heroes SET status = 'ACTIVE', archived_at = NULL, archived_reason = NULL, updated_at = NOW() WHERE id = $1`,
        [existing.id],
      );
    } catch {
      // Memory fallback updated
    }

    await this.callUpstreamJson(
      `${this.spaceApiUrl}/heroes/${encodeURIComponent(existing.id)}/restore`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
    );

    this.spaceLevelsCache = null;

    void this.bus?.publish({
      domain: 'hero',
      event: 'restored',
      dedupKey: `hero:restored:${existing.id}:${Date.now()}`,
      tags: ['hero', 'restored', ...(existing.tower ? [`tower:${existing.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: existing.id,
        actorId: existing.id,
        name: existing.name,
        tower: existing.tower ?? null,
      },
    });

    return this.findOne(existing.id);
  }

  /**
   * Полная очистка тестового персонажа (Purge): возвращает весь баланс в acc:emitter,
   * аннулирует тестовые награды и зоны в Space, шлёт `hero.deleted` (mode: PURGE) в NATS
   * и физически удаляет запись из `heroes`.
   */
  async purgeHero(
    idOrHandle: string,
    reason?: string | null,
    caller?: HeroCallerContext,
  ): Promise<{
    deleted: boolean;
    purged: boolean;
    id: string;
    economyReturn: any;
    spacePurge: any;
  }> {
    const existing = await this.findOne(idOrHandle);
    this.assertCanMutateHero(existing, caller);
    if (existing.isCanonical && !caller?.isAdmin) {
      throw new ForbiddenException('Канонического героя может удалить только администратор.');
    }

    const cleanReason = reason?.trim() || 'Очистка тестового персонажа (Purge)';

    const economyReturn = await this.callUpstreamJson(
      `${this.economyApiUrl}/api/economy/accounts/${encodeURIComponent(existing.id)}/return-balances`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'PURGE', reason: cleanReason }),
      },
    );

    const spacePurge = await this.callUpstreamJson(
      `${this.spaceApiUrl}/heroes/${encodeURIComponent(existing.id)}/purge`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cleanReason }),
      },
    );

    this.memoryHeroes.delete(existing.id);
    try {
      await this.db.query(`DELETE FROM heroes WHERE id = $1`, [existing.id]);
    } catch {
      // Memory fallback updated
    }

    this.spaceLevelsCache = null;

    void this.bus?.publish({
      domain: 'hero',
      event: 'deleted',
      dedupKey: `hero:deleted:${existing.id}:${Date.now()}`,
      tags: ['hero', 'deleted', 'purge', ...(existing.tower ? [`tower:${existing.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: existing.id,
        actorId: existing.id,
        name: existing.name,
        tower: existing.tower ?? null,
        mode: 'PURGE',
        reason: cleanReason,
        economyReturn,
      },
    });

    return {
      deleted: true,
      purged: true,
      id: existing.id,
      economyReturn,
      spacePurge,
    };
  }

  async deleteHero(
    idOrHandle: string,
    caller?: HeroCallerContext,
    opts?: { purge?: boolean; reason?: string },
  ): Promise<{ deleted: boolean; archived?: boolean; purged?: boolean; id: string }> {
    if (opts?.purge) {
      return this.purgeHero(idOrHandle, opts.reason, caller);
    }
    const res = await this.archiveHero(idOrHandle, opts?.reason, caller);
    return { deleted: false, archived: true, id: res.id };
  }

  async setAvatarImageUrl(heroId: string, avatarImageUrl: string | null): Promise<void> {
    const current = this.memoryHeroes.get(heroId);
    if (current) {
      this.memoryHeroes.set(heroId, { ...current, avatarImageUrl: avatarImageUrl || null });
    }
    try {
      await this.db.query(`UPDATE heroes SET avatar_image_url = $2, updated_at = NOW() WHERE id = $1`, [
        heroId,
        avatarImageUrl,
      ]);
    } catch {
      // Memory fallback already updated
    }
  }

  async getSkills(idOrHandle: string): Promise<{ actorId: string; actorName: string; skills: ActorSkillDto[] }> {
    const hero = await this.findOne(idOrHandle);
    return {
      actorId: hero.id,
      actorName: hero.name,
      skills: hero.skills ?? [],
    };
  }

  async upsertSkill(
    idOrHandle: string,
    dto: UpsertActorSkillDto,
    caller?: HeroCallerContext,
  ): Promise<{ actorId: string; skill: ActorSkillDto; skills: ActorSkillDto[] }> {
    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Название навыка (name) обязательно.');
    }
    const hero = await this.findOne(idOrHandle);
    this.assertCanMutateHero(hero, caller);

    const currentSkills = [...(hero.skills ?? [])];
    const generatedId = name
      .toLowerCase()
      .replace(/[^a-zа-яё0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const skillId = (dto.id?.trim() || generatedId || `skill-${Date.now()}`).toLowerCase();

    const rawCategory = (dto.category || 'ENGINEERING').trim().toUpperCase();
    const category: ActorSkillCategory = VALID_SKILL_CATEGORY_SET.has(rawCategory)
      ? (rawCategory as ActorSkillCategory)
      : 'ENGINEERING';

    const rawLevel = Number(dto.level ?? 4);
    const level = Math.min(
      5,
      Math.max(1, Math.round(Number.isFinite(rawLevel) ? rawLevel : 4)),
    ) as ActorSkillLevel;

    const tags = Array.isArray(dto.tags)
      ? Array.from(new Set(dto.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)))
      : [];

    const existingIdx = currentSkills.findIndex((s) => s.id === skillId);
    const nextSkill: ActorSkillDto = {
      id: skillId,
      name,
      category,
      level,
      ...(dto.description?.trim() ? { description: dto.description.trim() } : {}),
      tags,
      isPrimary: dto.isPrimary ?? (existingIdx >= 0 ? currentSkills[existingIdx].isPrimary : false),
      source: dto.source ?? (existingIdx >= 0 ? currentSkills[existingIdx].source ?? 'CUSTOM' : 'CUSTOM'),
    };

    if (existingIdx >= 0) {
      currentSkills[existingIdx] = nextSkill;
    } else {
      currentSkills.unshift(nextSkill);
    }

    await this.saveHeroSkills(hero.id, currentSkills);

    void this.bus?.publish({
      domain: 'hero',
      event: 'skill_upserted',
      dedupKey: `hero:skill:${hero.id}:${nextSkill.id}:${nextSkill.level}:${Date.now()}`,
      tags: ['hero', 'skill', ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: hero.id,
        name: hero.name,
        tower: hero.tower ?? null,
        skill: nextSkill,
      },
    });

    return { actorId: hero.id, skill: nextSkill, skills: currentSkills };
  }

  async deleteSkill(
    idOrHandle: string,
    skillId: string,
    caller?: HeroCallerContext,
  ): Promise<{ actorId: string; deleted: boolean; skills: ActorSkillDto[] }> {
    const hero = await this.findOne(idOrHandle);
    this.assertCanMutateHero(hero, caller);
    const cleanSkillId = (skillId || '').trim().toLowerCase();
    const currentSkills = hero.skills ?? [];
    const nextSkills = currentSkills.filter((s) => s.id.toLowerCase() !== cleanSkillId);
    if (nextSkills.length === currentSkills.length) {
      throw new NotFoundException(`Навык '${skillId}' не найден у героя '${hero.id}'.`);
    }
    await this.saveHeroSkills(hero.id, nextSkills);
    return { actorId: hero.id, deleted: true, skills: nextSkills };
  }

  private async saveHeroSkills(heroId: string, skills: ActorSkillDto[]): Promise<void> {
    const current = this.memoryHeroes.get(heroId);
    if (current) {
      this.memoryHeroes.set(heroId, { ...current, skills });
    }
    try {
      await this.db.query(`UPDATE heroes SET skills = $2::jsonb, updated_at = NOW() WHERE id = $1`, [
        heroId,
        JSON.stringify(skills),
      ]);
    } catch {
      // Memory fallback already updated
    }
  }

  async matchForTask(dto: MatchActorsForTaskDto): Promise<ActorTaskMatchDto[]> {
    const heroes = await this.findAll();
    return matchHeroesForTask(heroes, dto);
  }
}
