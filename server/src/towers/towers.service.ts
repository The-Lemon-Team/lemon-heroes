import crypto from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  ACTORS_SEED,
  ArenaActorCardDto,
  resolveTowerProfile,
  TOWERS_SEED,
  TowerAchievementDto,
  TowerAssetDto,
  TowerDetailDto,
  TowerDto,
  TowerElement,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import { HeroesService } from '../heroes/heroes.service';
import { SocialService } from '../social/social.service';
import {
  AttachTowerAssetDto,
  AwardTowerAchievementDto,
  TOWER_ELEMENTS,
} from './towers.dto';
import { TOWER_ACHIEVEMENTS_SEED } from './towers.seed';

function badgeDataUrl(glyph: string, from: string, to: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><circle cx="64" cy="64" r="46" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="3"/><text x="64" y="76" text-anchor="middle" font-size="44" font-family="Segoe UI Emoji, sans-serif">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

@Injectable()
export class TowersService implements OnModuleInit {
  private readonly logger = new Logger(TowersService.name);
  private readonly memoryAchievements = new Map<string, TowerAchievementDto>();
  private readonly memoryAssets = new Map<TowerElement, TowerAssetDto[]>();

  constructor(
    private readonly db: DatabaseService,
    private readonly heroes: HeroesService,
    @Optional() private readonly bus?: HeroesBusService,
    @Optional() private readonly socialService?: SocialService,
  ) {
    const seedHeroesById = new Map(ACTORS_SEED.map((h) => [h.id, h]));
    for (const seed of TOWER_ACHIEVEMENTS_SEED) {
      this.memoryAchievements.set(seed.id, {
        id: seed.id,
        towerElement: seed.towerElement,
        title: seed.title,
        description: seed.description,
        imageUrl: seed.imageUrl,
        badgeIcon: seed.badgeIcon,
        rarity: 'COMMON',
        awardedByActorId: null,
        awardedByName: seed.awardedByName,
        noteRef: seed.noteRef,
        visibility: 'PUBLIC',
        recipients: seed.recipientHeroIds.map((heroId) => {
          const hero = seedHeroesById.get(heroId);
          return {
            heroId,
            heroName: hero?.name ?? heroId,
            heroHandle: hero?.handle ?? heroId,
            heroAvatarIcon: hero?.avatarIcon ?? 'person',
            heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
            role: 'RECIPIENT',
          };
        }),
        createdAt: seed.createdAt,
      });
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.db.ensureSchema();
      await this.seedTowers();
      await this.seedAchievements();
    } catch (err) {
      this.logger.warn(
        `Towers seed skipped (DB offline?): ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /** Sync canonical tower profiles (including AIR -> WP / Winter Point) into PostgreSQL. */
  async seedTowers(): Promise<void> {
    for (const tower of TOWERS_SEED) {
      await this.db.query(
        `INSERT INTO towers
         (element, slug, title, short_name, emoji, subtitle, description,
          currency_code, currency_symbol, currency_name, accent_color, sort_order, is_open)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (element) DO UPDATE SET
           slug = EXCLUDED.slug,
           title = EXCLUDED.title,
           short_name = EXCLUDED.short_name,
           emoji = EXCLUDED.emoji,
           subtitle = EXCLUDED.subtitle,
           description = EXCLUDED.description,
           currency_code = EXCLUDED.currency_code,
           currency_symbol = EXCLUDED.currency_symbol,
           currency_name = EXCLUDED.currency_name,
           accent_color = EXCLUDED.accent_color,
           sort_order = EXCLUDED.sort_order,
           updated_at = NOW()`,
        [
          tower.element,
          tower.slug,
          tower.title,
          tower.shortName,
          tower.emoji,
          tower.subtitle,
          tower.description,
          tower.currencyCode,
          tower.currencySymbol,
          tower.currencyName,
          tower.accentColor,
          tower.sortOrder,
          tower.isOpen,
        ],
      );
    }
  }

  async seedAchievements(): Promise<void> {
    for (const achievement of TOWER_ACHIEVEMENTS_SEED) {
      await this.db.query(
        `INSERT INTO tower_achievements
         (id, tower_element, title, description, image_url, badge_icon, rarity,
          awarded_by_name, note_ref, visibility, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,'COMMON',$7,$8,'PUBLIC',$9)
         ON CONFLICT (id) DO NOTHING`,
        [
          achievement.id,
          achievement.towerElement,
          achievement.title,
          achievement.description,
          achievement.imageUrl,
          achievement.badgeIcon,
          achievement.awardedByName,
          achievement.noteRef,
          achievement.createdAt,
        ],
      );
      for (const heroId of achievement.recipientHeroIds) {
        await this.db.query(
          `INSERT INTO tower_achievement_recipients (achievement_id, hero_id)
           SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM heroes WHERE id = $2)
           ON CONFLICT DO NOTHING`,
          [achievement.id, heroId],
        );
      }
    }
  }

  async listTowers(): Promise<TowerDto[]> {
    try {
      const res = await this.db.query(`
        SELECT t.*,
          (SELECT count(*)::int FROM heroes h
            WHERE COALESCE(h.status, 'ACTIVE') <> 'ARCHIVED'
              AND (h.tower = t.element
               OR (t.element = 'GENESIS' AND (h.tower IS NULL OR h.tower = '')))) AS heroes_count,
          (SELECT count(*)::int FROM tower_achievements a WHERE a.tower_element = t.element) AS achievements_count,
          (SELECT count(*)::int FROM tower_assets s WHERE s.tower_element = t.element) AS assets_count,
          (SELECT COALESCE(s.thumbnail_url, s.url) FROM tower_assets s
            WHERE s.tower_element = t.element AND s.kind = 'IMAGE'
            ORDER BY s.sort_order ASC, s.created_at DESC LIMIT 1) AS cover_image_url,
          (SELECT s.tags FROM tower_assets s
            WHERE s.tower_element = t.element AND s.kind = 'IMAGE'
            ORDER BY s.sort_order ASC, s.created_at DESC LIMIT 1) AS cover_tags
        FROM towers t
        ORDER BY t.sort_order ASC, t.element ASC
      `);
      if (res.rows.length > 0) {
        return res.rows.map((row) => this.mapTowerRow(row));
      }
    } catch {
      // Fallback to seeded in-memory towers when PostgreSQL is offline
    }

    const allHeroes = await this.heroes.findAll();
    const achievements = Array.from(this.memoryAchievements.values());
    return TOWERS_SEED
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder || a.element.localeCompare(b.element))
      .map((seed) => {
        const heroesCount =
          seed.element === 'GENESIS'
            ? allHeroes.filter((h) => !h.tower).length
            : allHeroes.filter((h) => h.tower === seed.element).length;
        const achievementsCount = achievements.filter((a) => a.towerElement === seed.element).length;
        const memAssets = this.memoryAssets.get(seed.element) ?? [];
        const firstImg = memAssets.find((a) => a.kind === 'IMAGE');
        return {
          ...seed,
          description: seed.description || '',
          coverImageUrl: firstImg ? (firstImg.thumbnailUrl || firstImg.url) : null,
          coverTags: firstImg?.tags ?? [],
          counts: {
            heroes: heroesCount,
            achievements: achievementsCount,
            assets: memAssets.length,
          },
        };
      });
  }

  async getTower(slugOrElement: string): Promise<TowerDetailDto> {
    const seed = resolveTowerProfile(slugOrElement);
    if (!seed) throw new NotFoundException(`Башня '${slugOrElement}' не найдена.`);

    let tower: TowerDto | null = null;
    try {
      const towerRes = await this.db.query(
        `SELECT * FROM towers WHERE element = $1 OR slug = $2 LIMIT 1`,
        [seed.element, seed.slug],
      );
      if (towerRes.rows[0]) {
        tower = this.mapTowerRow(towerRes.rows[0]);
      }
    } catch {
      // Fallback to seeded tower below
    }

    if (!tower) {
      tower = {
        ...seed,
        description: seed.description || '',
      };
    }

    const allHeroes = await this.heroes.findAll(
      tower.element === 'GENESIS' ? {} : { tower: tower.element },
    );
    const roster =
      tower.element === 'GENESIS'
        ? allHeroes.filter((hero) => !hero.tower)
        : allHeroes;

    const [achievements, assets] = await Promise.all([
      this.listAchievements({ tower: tower.element }),
      this.listAssets(tower.element),
    ]);

    const firstImageAsset = assets.find((a) => a.kind === 'IMAGE');

    return {
      tower: {
        ...tower,
        coverImageUrl: tower.coverImageUrl ?? (firstImageAsset ? (firstImageAsset.thumbnailUrl || firstImageAsset.url) : null),
        coverTags: tower.coverTags?.length ? tower.coverTags : (firstImageAsset?.tags ?? []),
        counts: tower.counts ?? {
          heroes: roster.length,
          achievements: achievements.length,
          assets: assets.length,
        },
      },
      heroes: roster as ArenaActorCardDto[],
      achievements,
      assets,
    };
  }

  async listAchievements(filter?: { heroId?: string; tower?: string }): Promise<TowerAchievementDto[]> {
    let resolvedHeroId = filter?.heroId?.trim() || undefined;
    if (resolvedHeroId) {
      try {
        const hero = await this.heroes.findOne(resolvedHeroId);
        resolvedHeroId = hero.id;
      } catch {
        // Keep raw filter value if hero not found
      }
    }

    try {
      const where: string[] = [];
      const params: unknown[] = [];
      if (filter?.tower) {
        params.push(this.normalizeElement(filter.tower));
        where.push(`a.tower_element = $${params.length}`);
      }
      if (resolvedHeroId) {
        params.push(resolvedHeroId);
        where.push(
          `EXISTS (SELECT 1 FROM tower_achievement_recipients r2
                   WHERE r2.achievement_id = a.id AND r2.hero_id = $${params.length})`,
        );
      }

      const res = await this.db.query(
        `SELECT a.*,
          COALESCE(
            json_agg(
              json_build_object(
                'heroId', r.hero_id,
                'role', r.role,
                'heroName', h.name,
                'heroHandle', h.handle,
                'heroAvatarIcon', h.avatar_icon,
                'heroAvatarImageUrl', h.avatar_image_url
              )
            ) FILTER (WHERE r.hero_id IS NOT NULL),
            '[]'::json
          ) AS recipients
         FROM tower_achievements a
         LEFT JOIN tower_achievement_recipients r ON r.achievement_id = a.id
         LEFT JOIN heroes h ON h.id = r.hero_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         GROUP BY a.id
         ORDER BY a.created_at DESC`,
        params,
      );
      return res.rows.map((row) => this.mapAchievementRow(row));
    } catch {
      const towerEl = filter?.tower ? this.normalizeElement(filter.tower) : undefined;
      const allHeroes = await this.heroes.findAll();
      const heroMap = new Map(allHeroes.map((h) => [h.id, h]));

      return Array.from(this.memoryAchievements.values())
        .filter((ach) => {
          if (towerEl && ach.towerElement !== towerEl) return false;
          if (resolvedHeroId && !ach.recipients.some((r) => r.heroId === resolvedHeroId)) return false;
          return true;
        })
        .map((ach) => ({
          ...ach,
          recipients: ach.recipients.map((r) => {
            const hero = heroMap.get(r.heroId);
            return hero
              ? {
                  ...r,
                  heroName: hero.name,
                  heroHandle: hero.handle,
                  heroAvatarIcon: hero.avatarIcon,
                  heroAvatarImageUrl: hero.avatarImageUrl ?? null,
                }
              : r;
          }),
        }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }
  }

  async awardAchievement(dto: AwardTowerAchievementDto): Promise<TowerAchievementDto> {
    const title = String(dto.title || '').trim();
    const description = String(dto.description || '').trim();
    if (!title || !description) {
      throw new BadRequestException('title и description обязательны.');
    }
    const recipientIds = Array.from(
      new Set((dto.recipientHeroIds ?? []).map((id) => String(id || '').trim()).filter(Boolean)),
    );
    if (recipientIds.length === 0) {
      throw new BadRequestException('Нужен хотя бы один получатель достижения.');
    }

    const heroesRes = await this.db.query<{ id: string }>(
      `SELECT id FROM heroes WHERE id = ANY($1::text[])`,
      [recipientIds],
    );
    const found = new Set(heroesRes.rows.map((row) => row.id));
    const missing = recipientIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(`Герои не найдены: ${missing.join(', ')}`);
    }

    const towerElement = dto.towerElement ? this.normalizeElement(dto.towerElement) : null;
    if (towerElement) {
      const towerRes = await this.db.query(`SELECT 1 FROM towers WHERE element = $1`, [towerElement]);
      if (towerRes.rowCount === 0) {
        throw new BadRequestException(`Башня '${towerElement}' не найдена.`);
      }
    }

    const id = `ach-${crypto.randomUUID().slice(0, 10)}`;
    const badgeIcon = dto.badgeIcon?.trim() || '🏆';
    const imageUrl = dto.imageUrl?.trim() || badgeDataUrl(badgeIcon, '#f59e0b', '#7c3aed');

    await this.db.query(
      `INSERT INTO tower_achievements
       (id, tower_element, title, description, image_url, badge_icon, rarity,
        awarded_by_actor_id, awarded_by_name, note_ref, visibility)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        id,
        towerElement,
        title,
        description,
        imageUrl,
        badgeIcon,
        dto.rarity || 'COMMON',
        dto.awardedByActorId?.trim() || null,
        dto.awardedByName?.trim() || 'ThinkPad Hero',
        dto.noteRef?.trim() || null,
        dto.visibility || 'PUBLIC',
      ],
    );
    for (const heroId of recipientIds) {
      await this.db.query(
        `INSERT INTO tower_achievement_recipients (achievement_id, hero_id) VALUES ($1,$2)`,
        [id, heroId],
      );
    }

    const [created] = await this.listAchievements({ tower: towerElement ?? undefined });
    const achievement = created && created.id === id
      ? created
      : (await this.listAchievements()).find((item) => item.id === id);
    if (!achievement) throw new NotFoundException('Достижение не найдено после создания.');

    void this.bus?.publish({
      domain: 'tower',
      event: 'achievement_awarded',
      dedupKey: `tower:achievement:${achievement.id}`,
      tags: [
        'achievement',
        ...(achievement.towerElement ? [`tower:${achievement.towerElement.toLowerCase()}`] : []),
      ],
      payload: { achievement },
    });

    return achievement;
  }

  async listAssets(tower: string): Promise<TowerAssetDto[]> {
    const element = this.normalizeElement(tower);
    try {
      const res = await this.db.query(
        `SELECT * FROM tower_assets WHERE tower_element = $1
         ORDER BY sort_order ASC, created_at DESC`,
        [element],
      );
      return res.rows.map((row) => this.mapAssetRow(row));
    } catch {
      return this.memoryAssets.get(element) ?? [];
    }
  }

  async attachAsset(tower: string, dto: AttachTowerAssetDto): Promise<TowerAssetDto> {
    const element = this.normalizeElement(tower);
    const title = String(dto.title || '').trim();
    const url = String(dto.url || '').trim();
    if (!title || !url) throw new BadRequestException('title и url обязательны.');

    const towerRes = await this.db.query(`SELECT 1 FROM towers WHERE element = $1`, [element]);
    if (towerRes.rowCount === 0) throw new NotFoundException(`Башня '${element}' не найдена.`);

    const id = `asset-${crypto.randomUUID().slice(0, 10)}`;
    const res = await this.db.query(
      `INSERT INTO tower_assets
       (id, tower_element, media_asset_id, title, description, kind, url, thumbnail_url,
        filename, mime_type, actor_id, tags, visibility, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::text[],$13,$14)
       RETURNING *`,
      [
        id,
        element,
        dto.mediaAssetId?.trim() || null,
        title,
        dto.description?.trim() || null,
        dto.kind || 'IMAGE',
        url,
        dto.thumbnailUrl?.trim() || null,
        dto.filename?.trim() || null,
        dto.mimeType?.trim() || null,
        dto.actorId?.trim() || null,
        dto.tags ?? [],
        dto.visibility || 'PUBLIC',
        dto.sortOrder ?? 0,
      ],
    );
    const attached = this.mapAssetRow(res.rows[0]);
    void this.bus?.publish({
      domain: 'tower',
      event: 'asset_attached',
      dedupKey: `tower:asset:${attached.id}`,
      tags: [
        'tower-asset',
        `tower:${attached.towerElement.toLowerCase()}`,
        String(attached.kind).toLowerCase(),
      ],
      payload: { asset: attached },
    });
    return attached;
  }

  async deleteAsset(tower: string, assetId: string): Promise<{ deleted: boolean; id: string }> {
    const element = this.normalizeElement(tower);
    const res = await this.db.query<any>(
      `DELETE FROM tower_assets WHERE id = $1 AND tower_element = $2 RETURNING id, media_asset_id AS "mediaAssetId", url, thumbnail_url AS "thumbnailUrl"`,
      [assetId, element],
    );
    const deletedRow = res.rows[0];
    const deleted = (res.rowCount ?? 0) > 0;
    if (deleted) {
      await this.socialService?.cleanupAssetAnnouncementPosts({
        scope: 'tower',
        assetId,
        mediaAssetId: deletedRow?.mediaAssetId ?? null,
        url: deletedRow?.url ?? null,
        thumbnailUrl: deletedRow?.thumbnailUrl ?? null,
      });
      void this.bus?.publish({
        domain: 'tower',
        event: 'asset_deleted',
        dedupKey: `tower:asset-deleted:${element}:${assetId}:${Date.now()}`,
        tags: ['tower-asset', 'asset-deleted', `tower:${element.toLowerCase()}`],
        payload: {
          towerElement: element,
          assetId,
          mediaAssetId: deletedRow?.mediaAssetId ?? null,
          url: deletedRow?.url ?? null,
          thumbnailUrl: deletedRow?.thumbnailUrl ?? null,
        },
      });
    }
    return { deleted, id: assetId };
  }

  private normalizeElement(raw: string): TowerElement {
    const clean = String(raw || '').trim().toUpperCase();
    if (!TOWER_ELEMENTS.includes(clean as TowerElement)) {
      throw new BadRequestException(`Неизвестная башня: ${raw}`);
    }
    return clean as TowerElement;
  }

  private mapTowerRow(row: any): TowerDto {
    return {
      element: row.element,
      slug: row.slug,
      title: row.title,
      shortName: row.short_name,
      emoji: row.emoji,
      subtitle: row.subtitle,
      description: row.description || '',
      currencyCode: row.currency_code,
      currencySymbol: row.currency_symbol,
      currencyName: row.currency_name,
      accentColor: row.accent_color,
      sortOrder: Number(row.sort_order ?? 0),
      isOpen: Boolean(row.is_open),
      coverImageUrl: row.cover_image_url ?? null,
      coverTags: Array.isArray(row.cover_tags) ? row.cover_tags : [],
      ...(row.heroes_count !== undefined
        ? {
            counts: {
              heroes: Number(row.heroes_count ?? 0),
              achievements: Number(row.achievements_count ?? 0),
              assets: Number(row.assets_count ?? 0),
            },
          }
        : {}),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
    };
  }

  private mapAchievementRow(row: any): TowerAchievementDto {
    const recipients = Array.isArray(row.recipients) ? row.recipients : [];
    return {
      id: row.id,
      towerElement: row.tower_element ?? null,
      title: row.title,
      description: row.description,
      imageUrl: row.image_url,
      badgeIcon: row.badge_icon ?? null,
      rarity: row.rarity || 'COMMON',
      awardedByActorId: row.awarded_by_actor_id ?? null,
      awardedByName: row.awarded_by_name || 'ThinkPad Hero',
      noteRef: row.note_ref ?? null,
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      recipients: recipients.map((recipient: any) => ({
        heroId: recipient.heroId,
        heroName: recipient.heroName,
        heroHandle: recipient.heroHandle,
        heroAvatarIcon: recipient.heroAvatarIcon,
        heroAvatarImageUrl: recipient.heroAvatarImageUrl ?? null,
        role: recipient.role || 'RECIPIENT',
      })),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    };
  }

  private mapAssetRow(row: any): TowerAssetDto {
    return {
      id: row.id,
      towerElement: row.tower_element,
      mediaAssetId: row.media_asset_id ?? null,
      title: row.title,
      description: row.description ?? null,
      kind: row.kind || 'IMAGE',
      url: row.url,
      thumbnailUrl: row.thumbnail_url ?? null,
      filename: row.filename ?? null,
      mimeType: row.mime_type ?? null,
      actorId: row.actor_id ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      sortOrder: Number(row.sort_order ?? 0),
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    };
  }
}
