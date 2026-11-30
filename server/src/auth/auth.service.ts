import crypto from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';
import {
  generateProfileToken,
  hashProfileToken,
  normalizeTokenScopes,
} from './profile-token.utils';

export interface AuthenticatedProfile {
  id: string;
  handle: string;
  displayName: string;
  avatarIcon: string | null;
  playerType: 'HUMAN' | 'AGENT' | 'GM';
  isAdmin: boolean;
  defaultFeedSlug: string | null;
  tokenId: string;
  tokenLabel: string | null;
  tokenPrefix: string;
  scopes: string[];
}

export class IssueProfileTokenDto {
  @ApiPropertyOptional({ description: 'Human-readable token label' })
  label?: string;

  @ApiPropertyOptional({ description: 'Token scopes', type: [String] })
  scopes?: string[];

  @ApiPropertyOptional({ description: 'Optional ISO-8601 expiration timestamp', nullable: true })
  expiresAt?: string | null;
}

@Injectable()
export class AuthService {
  constructor(private readonly db: DatabaseService) {}

  async resolveToken(rawToken: string): Promise<AuthenticatedProfile | null> {
    const clean = (rawToken || '').trim();
    if (!clean) return null;

    try {
      const tokenHash = hashProfileToken(clean);
      const { rows } = await this.db.query<any>(
        `
          SELECT
            t.id::text AS "tokenId",
            t.label AS "tokenLabel",
            t.token_prefix AS "tokenPrefix",
            t.scopes,
            p.id::text AS id,
            p.handle,
            p.display_name AS "displayName",
            p.avatar_icon AS "avatarIcon",
            p.player_type::text AS "playerType",
            COALESCE(p.is_admin, FALSE) AS "isAdmin",
            p.default_feed_slug AS "defaultFeedSlug"
          FROM profile_api_tokens t
          JOIN profiles p ON p.id = t.profile_id
          WHERE t.token_hash = $1
            AND t.revoked_at IS NULL
            AND (t.expires_at IS NULL OR t.expires_at > NOW())
          LIMIT 1
        `,
        [tokenHash],
      );

      const row = rows[0];
      if (!row) return null;

      void this.db
        .query(`UPDATE profile_api_tokens SET last_used_at = NOW() WHERE id = $1::uuid`, [row.tokenId])
        .catch(() => undefined);

      return {
        id: row.id,
        handle: row.handle,
        displayName: row.displayName,
        avatarIcon: row.avatarIcon ?? null,
        playerType: row.playerType,
        isAdmin: Boolean(row.isAdmin),
        defaultFeedSlug: row.defaultFeedSlug ?? null,
        tokenId: row.tokenId,
        tokenLabel: row.tokenLabel ?? null,
        tokenPrefix: row.tokenPrefix,
        scopes: Array.isArray(row.scopes) ? row.scopes : [],
      };
    } catch {
      return null;
    }
  }

  async getProfileById(profileId: string) {
    const clean = (profileId || '').trim();
    if (!clean) return null;
    try {
      const { rows } = await this.db.query<any>(
        `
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
          WHERE id = $1::uuid
          LIMIT 1
        `,
        [clean],
      );
      return rows[0] ?? null;
    } catch {
      return null;
    }
  }

  async listTokens(profileId: string) {
    const { rows } = await this.db.query(
      `
        SELECT
          id::text AS id,
          profile_id::text AS "profileId",
          label,
          token_prefix AS "tokenPrefix",
          scopes,
          created_at AS "createdAt",
          last_used_at AS "lastUsedAt",
          expires_at AS "expiresAt",
          revoked_at AS "revokedAt"
        FROM profile_api_tokens
        WHERE profile_id = $1::uuid
        ORDER BY created_at DESC
      `,
      [profileId],
    );
    return rows;
  }

  async issueToken(profileId: string, dto: IssueProfileTokenDto) {
    const profile = await this.getProfileById(profileId);
    if (!profile) {
      throw new NotFoundException(`Профиль '${profileId}' не найден.`);
    }
    const scopes = normalizeTokenScopes(dto.scopes, Boolean(profile.isAdmin));
    const { token, tokenHash, tokenPrefix } = generateProfileToken(Boolean(profile.isAdmin));
    const id = crypto.randomUUID();
    await this.db.query(
      `
        INSERT INTO profile_api_tokens (id, profile_id, label, token_hash, token_prefix, scopes, expires_at)
        VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::timestamptz)
      `,
      [id, profileId, dto.label?.trim() || null, tokenHash, tokenPrefix, scopes, dto.expiresAt || null],
    );
    return {
      id,
      profileId,
      label: dto.label?.trim() || null,
      tokenPrefix,
      scopes,
      token,
    };
  }

  async revokeToken(profileId: string, tokenId: string) {
    const res = await this.db.query(
      `
        UPDATE profile_api_tokens
        SET revoked_at = NOW()
        WHERE id = $1::uuid AND profile_id = $2::uuid AND revoked_at IS NULL
        RETURNING id::text AS id
      `,
      [tokenId, profileId],
    );
    if (!res.rows[0]) {
      throw new NotFoundException(`Токен '${tokenId}' не найден.`);
    }
    return { revoked: true, id: tokenId };
  }
}
