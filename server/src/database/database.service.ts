import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  public readonly pool: Pool;
  public readonly databaseUrl: string;
  public readonly databaseName: string;
  private schemaReady = false;

  constructor() {
    this.databaseUrl =
      process.env.DATABASE_URL ||
      'postgresql://lemon:lemon_dev_password@127.0.0.1:5445/lemon_heroes_db';
    this.databaseName = this.databaseUrl.split('/').pop()?.split('?')[0] || 'lemon_heroes_db';
    this.pool = new Pool({ connectionString: this.databaseUrl });
  }

  async query<T extends QueryResultRow = any>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, params);
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSchema();
    } catch (err) {
      this.logger.warn(
        `PostgreSQL schema init skipped (DB offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end().catch(() => undefined);
  }

  async ensureSchema(): Promise<boolean> {
    if (this.schemaReady) return true;

    await this.pool.query(`
      DO $$ BEGIN
        CREATE TYPE "PlayerType" AS ENUM ('HUMAN', 'AGENT', 'GM');
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "HeroRelationType" AS ENUM ('FOLLOW', 'ALLY', 'RIVAL', 'MENTOR');
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "HeroCardType" AS ENUM ('IDENTITY', 'SKIN', 'DECISION', 'ERA');
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "HeroCardRarity" AS ENUM ('COMMON', 'RARE', 'EPIC', 'MYTHIC');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id UUID PRIMARY KEY,
        handle TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        avatar_icon TEXT,
        player_type "PlayerType" NOT NULL DEFAULT 'HUMAN',
        is_admin BOOLEAN NOT NULL DEFAULT FALSE,
        default_feed_slug TEXT,
        seasons_user_id TEXT,
        seasons_user_key TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS profile_api_tokens (
        id UUID PRIMARY KEY,
        profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        label TEXT,
        token_hash TEXT UNIQUE NOT NULL,
        token_prefix TEXT NOT NULL,
        scopes TEXT[] NOT NULL DEFAULT ARRAY['heroes:read', 'heroes:write', 'mcp:access'],
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_used_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS profile_api_tokens_profile_idx ON profile_api_tokens(profile_id);
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS heroes (
        id TEXT PRIMARY KEY,
        handle TEXT UNIQUE NOT NULL,
        flow_id TEXT,
        owner_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        category_label TEXT NOT NULL,
        avatar_icon TEXT NOT NULL,
        avatar_image_url TEXT,
        accent_color TEXT NOT NULL,
        rank_label TEXT NOT NULL,
        quote TEXT NOT NULL,
        paradox_philosophy TEXT NOT NULL,
        favorite_desire TEXT NOT NULL,
        affinities TEXT[] NOT NULL DEFAULT '{}'::text[],
        skills JSONB NOT NULL DEFAULT '[]'::jsonb,
        sample_voices JSONB NOT NULL DEFAULT '{}'::jsonb,
        tower TEXT,
        specialization TEXT,
        secondary_specializations TEXT[] NOT NULL DEFAULT '{}'::text[],
        work_mode TEXT,
        engineering_role TEXT,
        everyday_role TEXT,
        work_conditions TEXT[] NOT NULL DEFAULT '{}'::text[],
        guild_rank TEXT,
        era TEXT,
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        is_lead BOOLEAN NOT NULL DEFAULT FALSE,
        is_canonical BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS guild_rank TEXT;
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE';
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS archived_reason TEXT;
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS specialization TEXT;
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS secondary_specializations TEXT[] NOT NULL DEFAULT '{}'::text[];
      ALTER TABLE heroes ADD COLUMN IF NOT EXISTS work_mode TEXT;
      CREATE INDEX IF NOT EXISTS heroes_tower_idx ON heroes(tower);
      CREATE INDEX IF NOT EXISTS heroes_specialization_idx ON heroes(specialization);
      CREATE INDEX IF NOT EXISTS heroes_category_idx ON heroes(category);
      CREATE INDEX IF NOT EXISTS heroes_status_idx ON heroes(status);
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS hero_showcase_assets (
        id TEXT PRIMARY KEY,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        media_asset_id TEXT,
        slot TEXT NOT NULL DEFAULT 'GALLERY',
        intent TEXT NOT NULL DEFAULT 'showcase',
        vector_tag TEXT,
        title TEXT,
        caption TEXT,
        url TEXT NOT NULL,
        thumbnail_url TEXT,
        filename TEXT,
        mime_type TEXT,
        source_asset_id TEXT,
        style TEXT,
        prompt TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        sort_order INTEGER NOT NULL DEFAULT 0,
        usage_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      DROP INDEX IF EXISTS idx_hero_showcase_hero_featured;
      ALTER TABLE hero_showcase_assets DROP COLUMN IF EXISTS is_featured;
      CREATE INDEX IF NOT EXISTS idx_hero_showcase_hero_slot ON hero_showcase_assets(hero_id, slot);

      CREATE TABLE IF NOT EXISTS hero_deleted_hub_assets (
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        media_asset_id TEXT NOT NULL,
        deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (hero_id, media_asset_id)
      );
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS hero_cards (
        id TEXT PRIMARY KEY,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        description TEXT,
        card_type "HeroCardType" NOT NULL DEFAULT 'IDENTITY',
        rarity "HeroCardRarity" NOT NULL DEFAULT 'COMMON',
        era TEXT,
        intent TEXT NOT NULL DEFAULT 'showcase',
        tower TEXT,
        artwork_url TEXT,
        thumbnail_url TEXT,
        media_asset_id TEXT,
        prompt TEXT,
        style TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        stats JSONB NOT NULL DEFAULT '{}'::jsonb,
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        created_by_profile_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE hero_cards DROP COLUMN IF EXISTS is_featured;
      CREATE INDEX IF NOT EXISTS idx_hero_cards_hero_type ON hero_cards(hero_id, card_type);
      CREATE INDEX IF NOT EXISTS idx_hero_cards_tower ON hero_cards(tower);

      CREATE TABLE IF NOT EXISTS hero_portfolio_items (
        id TEXT PRIMARY KEY,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        description TEXT,
        work_type TEXT NOT NULL DEFAULT 'EXAMPLE',
        skill_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
        asset_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
        gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
        cover_url TEXT,
        thumbnail_url TEXT,
        media_asset_id TEXT,
        era TEXT,
        style TEXT,
        prompt TEXT,
        result_url TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
        is_featured BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        created_by_profile_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE hero_portfolio_items ADD COLUMN IF NOT EXISTS gallery JSONB NOT NULL DEFAULT '[]'::jsonb;
      CREATE INDEX IF NOT EXISTS idx_hero_portfolio_hero ON hero_portfolio_items(hero_id, sort_order, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_hero_portfolio_skill_ids ON hero_portfolio_items USING GIN (skill_ids);

      CREATE TABLE IF NOT EXISTS heroes_meta_migrations (
        key TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS hero_relations (
        id TEXT PRIMARY KEY,
        source_hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        target_hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        relation_type "HeroRelationType" NOT NULL DEFAULT 'FOLLOW',
        note TEXT,
        created_by_profile_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (source_hero_id, target_hero_id, relation_type)
      );
      CREATE INDEX IF NOT EXISTS idx_hero_relations_target ON hero_relations(target_hero_id);
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS hero_posts (
        id TEXT PRIMARY KEY,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        co_hero_id TEXT REFERENCES heroes(id) ON DELETE SET NULL,
        author_profile_id UUID,
        parent_post_id TEXT REFERENCES hero_posts(id) ON DELETE CASCADE,
        post_type TEXT NOT NULL DEFAULT 'thought',
        intent TEXT NOT NULL DEFAULT 'showcase',
        event_kind TEXT NOT NULL DEFAULT 'manual',
        source_app TEXT DEFAULT 'lemon-heroes',
        event_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
        external_event_id TEXT,
        tower TEXT,
        title TEXT,
        text TEXT NOT NULL,
        mood_emoji TEXT,
        vector_tag TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        media_attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
        card_id TEXT,
        portfolio_item_id TEXT,
        is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
        seasons_note_id TEXT,
        seasons_feed_slug TEXT,
        seasons_synced_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE hero_posts ADD COLUMN IF NOT EXISTS event_kind TEXT NOT NULL DEFAULT 'manual';
      ALTER TABLE hero_posts ADD COLUMN IF NOT EXISTS source_app TEXT DEFAULT 'lemon-heroes';
      ALTER TABLE hero_posts ADD COLUMN IF NOT EXISTS event_meta JSONB NOT NULL DEFAULT '{}'::jsonb;
      ALTER TABLE hero_posts ADD COLUMN IF NOT EXISTS external_event_id TEXT;
      ALTER TABLE hero_posts ADD COLUMN IF NOT EXISTS portfolio_item_id TEXT;
      CREATE INDEX IF NOT EXISTS idx_hero_posts_hero_created ON hero_posts(hero_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_hero_posts_parent ON hero_posts(parent_post_id);
      CREATE INDEX IF NOT EXISTS idx_hero_posts_tower ON hero_posts(tower);
      CREATE INDEX IF NOT EXISTS idx_hero_posts_event_kind ON hero_posts(event_kind);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_hero_posts_external_event
        ON hero_posts(external_event_id) WHERE external_event_id IS NOT NULL;

      CREATE TABLE IF NOT EXISTS hero_post_reactions (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL REFERENCES hero_posts(id) ON DELETE CASCADE,
        reactor_hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        emoji TEXT NOT NULL DEFAULT '❤️',
        author_profile_id UUID,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (post_id, reactor_hero_id, emoji)
      );
      CREATE INDEX IF NOT EXISTS idx_hero_post_reactions_post ON hero_post_reactions(post_id);
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS towers (
        element TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        short_name TEXT NOT NULL,
        emoji TEXT NOT NULL,
        subtitle TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        currency_code TEXT NOT NULL,
        currency_symbol TEXT NOT NULL,
        currency_name TEXT NOT NULL,
        accent_color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_open BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS tower_achievements (
        id TEXT PRIMARY KEY,
        tower_element TEXT REFERENCES towers(element) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        image_url TEXT NOT NULL,
        badge_icon TEXT,
        rarity TEXT NOT NULL DEFAULT 'COMMON',
        awarded_by_actor_id TEXT,
        awarded_by_name TEXT NOT NULL DEFAULT 'ThinkPad Hero',
        note_ref TEXT,
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_tower_achievements_tower
        ON tower_achievements(tower_element, created_at DESC);

      CREATE TABLE IF NOT EXISTS tower_achievement_recipients (
        achievement_id TEXT NOT NULL REFERENCES tower_achievements(id) ON DELETE CASCADE,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'RECIPIENT',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (achievement_id, hero_id)
      );
      CREATE INDEX IF NOT EXISTS idx_tower_achievement_recipients_hero
        ON tower_achievement_recipients(hero_id);

      CREATE TABLE IF NOT EXISTS tower_assets (
        id TEXT PRIMARY KEY,
        tower_element TEXT NOT NULL REFERENCES towers(element) ON DELETE CASCADE,
        media_asset_id TEXT,
        title TEXT NOT NULL,
        description TEXT,
        kind TEXT NOT NULL DEFAULT 'IMAGE',
        url TEXT NOT NULL,
        thumbnail_url TEXT,
        filename TEXT,
        mime_type TEXT,
        actor_id TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        visibility TEXT NOT NULL DEFAULT 'PUBLIC',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE tower_assets DROP COLUMN IF EXISTS is_featured;
      CREATE INDEX IF NOT EXISTS idx_tower_assets_tower
        ON tower_assets(tower_element, sort_order, created_at DESC);

      CREATE TABLE IF NOT EXISTS hero_bus_events (
        id TEXT PRIMARY KEY,
        seq BIGSERIAL,
        topic TEXT NOT NULL,
        project_slug TEXT NOT NULL,
        domain TEXT NOT NULL,
        event TEXT NOT NULL,
        source_app TEXT NOT NULL,
        correlation_id TEXT,
        dedup_key TEXT,
        tags TEXT[] NOT NULL DEFAULT '{}'::text[],
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_hero_bus_events_topic ON hero_bus_events(topic, created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_hero_bus_events_dedup
        ON hero_bus_events(dedup_key) WHERE dedup_key IS NOT NULL;

      CREATE TABLE IF NOT EXISTS hero_pathway_events (
        id TEXT PRIMARY KEY,
        hero_id TEXT NOT NULL REFERENCES heroes(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        tower_from TEXT,
        tower_to TEXT,
        waypoint_id TEXT,
        waypoint_title TEXT,
        waypoint_stage TEXT,
        task_id TEXT,
        task_title TEXT,
        achievement_id TEXT,
        source_app TEXT NOT NULL DEFAULT 'lemon-heroes',
        external_event_id TEXT,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_hero_pathway_hero_created
        ON hero_pathway_events(hero_id, created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_hero_pathway_external_event
        ON hero_pathway_events(hero_id, external_event_id) WHERE external_event_id IS NOT NULL;
    `);

    this.schemaReady = true;
    return true;
  }
}
