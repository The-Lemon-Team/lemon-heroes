import crypto from 'node:crypto';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';

export class RegisterProfileDto {
  @ApiProperty({ description: 'Unique handle', example: 'alexey_bathrobe' })
  handle!: string;

  @ApiProperty({ description: 'Human-readable display name', example: 'Алексей (в халате)' })
  displayName!: string;

  @ApiPropertyOptional({ description: 'Material icon key or avatar', example: 'person' })
  avatarIcon?: string;

  @ApiPropertyOptional({ description: 'Player type', enum: ['HUMAN', 'AGENT', 'GM'], default: 'HUMAN' })
  playerType?: 'HUMAN' | 'AGENT' | 'GM';

  @ApiPropertyOptional({ description: 'Grant global administrator privileges', default: false })
  isAdmin?: boolean;

  @ApiPropertyOptional({ description: 'Default Seasons feed slug' })
  defaultFeedSlug?: string;

  @ApiPropertyOptional({ description: 'Optional Lemon Seasons user ID' })
  seasonsUserId?: string;

  @ApiPropertyOptional({ description: 'Optional Lemon Seasons user key' })
  seasonsUserKey?: string;
}

export class UpdateProfileSeasonsDto {
  @ApiPropertyOptional({ description: 'Lemon Seasons user ID' })
  seasonsUserId?: string;

  @ApiPropertyOptional({ description: 'Lemon Seasons user key' })
  seasonsUserKey?: string;
}

const DEFAULT_PROFILES_SEED = [
  {
    id: '1f3e6a64-721c-4d1d-8d52-6c3f4e30d30b',
    handle: 'alexey_lead',
    displayName: 'Алексей (Guild Lead)',
    avatarIcon: 'person',
    playerType: 'HUMAN' as const,
    isAdmin: true,
    defaultFeedSlug: 'universe-personal-feed',
  },
  {
    id: '2a4b7c80-812d-4e2e-9e63-7d4f5a41e41c',
    handle: 'ai_guild_agent',
    displayName: '🤖 Игрок-Агент (AI Guild)',
    avatarIcon: 'smart_toy',
    playerType: 'AGENT' as const,
    isAdmin: false,
    defaultFeedSlug: 'universe-coding-sessions',
  },
  {
    // Canonical owner profile for actor-antigravity-agent / AI Agents (see ONBOARDING).
    id: 'a7e49c10-9100-4b22-a811-9000a6e17001',
    handle: 'antigravity_agent',
    displayName: 'AI Agents',
    avatarIcon: 'smart_toy',
    playerType: 'AGENT' as const,
    isAdmin: false,
    defaultFeedSlug: 'universe-coding-sessions',
  },
];

@Injectable()
export class ProfilesService implements OnModuleInit {
  private readonly logger = new Logger(ProfilesService.name);
  private readonly memoryProfiles = new Map<string, any>(
    DEFAULT_PROFILES_SEED.map((p) => [p.id, { ...p, createdAt: new Date().toISOString() }]),
  );

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.db.ensureSchema();
      for (const p of DEFAULT_PROFILES_SEED) {
        await this.db.query(
          `
            INSERT INTO profiles (id, handle, display_name, avatar_icon, player_type, is_admin, default_feed_slug)
            VALUES ($1::uuid, $2, $3, $4, $5::"PlayerType", $6, $7)
            ON CONFLICT (id) DO NOTHING
          `,
          [p.id, p.handle, p.displayName, p.avatarIcon, p.playerType, p.isAdmin, p.defaultFeedSlug],
        );
      }
    } catch (err) {
      this.logger.warn(
        `Profiles seed skipped (DB offline?): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async findAll() {
    try {
      const { rows } = await this.db.query(`
        SELECT
          id::text AS id,
          handle,
          display_name AS "displayName",
          avatar_icon AS "avatarIcon",
          player_type::text AS "playerType",
          COALESCE(is_admin, FALSE) AS "isAdmin",
          default_feed_slug AS "defaultFeedSlug",
          seasons_user_id AS "seasonsUserId",
          (seasons_user_key IS NOT NULL AND seasons_user_key <> '') AS "hasSeasonsKey",
          created_at AS "createdAt"
        FROM profiles
        ORDER BY created_at ASC
      `);
      return rows.length > 0 ? rows : Array.from(this.memoryProfiles.values());
    } catch {
      return Array.from(this.memoryProfiles.values());
    }
  }

  async create(dto: RegisterProfileDto) {
    const id = crypto.randomUUID();
    const cleanHandle = (dto.handle || `user_${Date.now()}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_');
    const displayName = (dto.displayName || cleanHandle).trim();
    const playerType = dto.playerType || 'HUMAN';
    const hasIsAdmin = dto.isAdmin !== undefined;
    const isAdmin = Boolean(dto.isAdmin);
    const avatarIcon =
      dto.avatarIcon ||
      (isAdmin ? 'admin_panel_settings' : playerType === 'AGENT' ? 'smart_toy' : 'person');
    const defaultFeedSlug = dto.defaultFeedSlug || `heroes-${cleanHandle}-feed`;

    try {
      const { rows } = await this.db.query(
        `
          INSERT INTO profiles (
            id, handle, display_name, avatar_icon, player_type, is_admin, default_feed_slug,
            seasons_user_id, seasons_user_key
          )
          VALUES ($1::uuid, $2, $3, $4, $5::"PlayerType", $6, $7, $8, $9)
          ON CONFLICT (handle) DO UPDATE SET
            display_name = EXCLUDED.display_name,
            avatar_icon = EXCLUDED.avatar_icon,
            player_type = COALESCE(EXCLUDED.player_type, profiles.player_type),
            is_admin = CASE WHEN $10::boolean THEN EXCLUDED.is_admin ELSE profiles.is_admin END,
            seasons_user_id = COALESCE(EXCLUDED.seasons_user_id, profiles.seasons_user_id),
            seasons_user_key = COALESCE(EXCLUDED.seasons_user_key, profiles.seasons_user_key)
          RETURNING
            id::text AS id,
            handle,
            display_name AS "displayName",
            avatar_icon AS "avatarIcon",
            player_type::text AS "playerType",
            COALESCE(is_admin, FALSE) AS "isAdmin",
            default_feed_slug AS "defaultFeedSlug",
            seasons_user_id AS "seasonsUserId",
            (seasons_user_key IS NOT NULL AND seasons_user_key <> '') AS "hasSeasonsKey",
            created_at AS "createdAt"
        `,
        [
          id,
          cleanHandle,
          displayName,
          avatarIcon,
          playerType,
          isAdmin,
          defaultFeedSlug,
          dto.seasonsUserId?.trim() || null,
          dto.seasonsUserKey?.trim() || null,
          hasIsAdmin,
        ],
      );
      return rows[0];
    } catch {
      const existing = Array.from(this.memoryProfiles.values()).find((p) => p.handle === cleanHandle);
      const record = {
        id: existing?.id ?? id,
        handle: cleanHandle,
        displayName,
        avatarIcon,
        playerType,
        isAdmin: hasIsAdmin ? isAdmin : Boolean(existing?.isAdmin),
        defaultFeedSlug,
        seasonsUserId: dto.seasonsUserId?.trim() || existing?.seasonsUserId || null,
        hasSeasonsKey: Boolean(dto.seasonsUserKey?.trim() || existing?.hasSeasonsKey),
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      this.memoryProfiles.set(record.id, record);
      return record;
    }
  }

  async updateSeasonsCredentials(id: string, dto: UpdateProfileSeasonsDto) {
    const { rows } = await this.db.query(
      `
        UPDATE profiles
        SET
          seasons_user_id = COALESCE($2, seasons_user_id),
          seasons_user_key = COALESCE($3, seasons_user_key)
        WHERE id = $1::uuid
        RETURNING
          id::text AS id,
          handle,
          display_name AS "displayName",
          avatar_icon AS "avatarIcon",
          player_type::text AS "playerType",
          COALESCE(is_admin, FALSE) AS "isAdmin",
          default_feed_slug AS "defaultFeedSlug",
          seasons_user_id AS "seasonsUserId",
          (seasons_user_key IS NOT NULL AND seasons_user_key <> '') AS "hasSeasonsKey",
          created_at AS "createdAt"
      `,
      [id, dto.seasonsUserId ?? null, dto.seasonsUserKey ?? null],
    );
    return rows[0];
  }
}
