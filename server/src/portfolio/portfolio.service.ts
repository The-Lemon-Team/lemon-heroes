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
  HeroPortfolioGalleryItemDto,
  HeroPortfolioGallerySource,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
  ListPortfolioQuery,
} from '@lemon/heroes-sdk';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import { HeroCallerContext, HeroesService } from '../heroes/heroes.service';
import { MediaSeasonsService } from '../media/media-seasons.service';
import {
  CreatePortfolioItemDto,
  UpdatePortfolioItemDto,
  VALID_PORTFOLIO_WORK_TYPES,
} from './portfolio.dto';
import { STARTER_PORTFOLIO_SEED } from './portfolio.seed';

const VALID_WORK_TYPE_SET = new Set<string>(VALID_PORTFOLIO_WORK_TYPES);

@Injectable()
export class PortfolioService implements OnModuleInit {
  private readonly logger = new Logger(PortfolioService.name);
  private readonly memoryItems = new Map<string, HeroPortfolioItemDto>();

  constructor(
    private readonly db: DatabaseService,
    private readonly heroesService: HeroesService,
    private readonly mediaSeasons: MediaSeasonsService,
    @Optional() private readonly bus?: HeroesBusService,
  ) {
    const now = new Date().toISOString();
    for (const seed of STARTER_PORTFOLIO_SEED) {
      this.memoryItems.set(seed.id, { ...seed, createdAt: now, updatedAt: now });
    }
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.db.ensureSchema();
      await this.seedStarterPortfolio();
    } catch (err) {
      this.logger.warn(
        `Hero portfolio seed skipped (DB offline?): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  private async seedStarterPortfolio(): Promise<void> {
    for (const item of STARTER_PORTFOLIO_SEED) {
      const normalizedGallery = this.normalizeGallery(item.gallery);
      await this.db.query(
        `
          INSERT INTO hero_portfolio_items (
            id, hero_id, slug, title, subtitle, description,
            work_type, skill_ids, asset_ids, gallery,
            cover_url, thumbnail_url, media_asset_id,
            era, style, prompt, result_url,
            tags, metrics, is_featured, sort_order, visibility
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10::jsonb,
            $11, $12, $13,
            $14, $15, $16, $17,
            $18, $19::jsonb, $20, $21, $22
          )
          ON CONFLICT (id) DO UPDATE SET
            cover_url = COALESCE(hero_portfolio_items.cover_url, EXCLUDED.cover_url),
            thumbnail_url = COALESCE(hero_portfolio_items.thumbnail_url, EXCLUDED.thumbnail_url),
            media_asset_id = COALESCE(hero_portfolio_items.media_asset_id, EXCLUDED.media_asset_id),
            gallery = CASE
              WHEN jsonb_array_length(COALESCE(hero_portfolio_items.gallery, '[]'::jsonb)) = 0
                THEN EXCLUDED.gallery
              ELSE hero_portfolio_items.gallery
            END,
            prompt = COALESCE(hero_portfolio_items.prompt, EXCLUDED.prompt),
            result_url = COALESCE(hero_portfolio_items.result_url, EXCLUDED.result_url)
        `,
        [
          item.id,
          item.heroId,
          item.slug,
          item.title,
          item.subtitle,
          item.description,
          item.workType,
          item.skillIds,
          item.assetIds,
          JSON.stringify(normalizedGallery),
          item.coverUrl,
          item.thumbnailUrl,
          item.mediaAssetId,
          item.era,
          item.style,
          item.prompt,
          item.resultUrl,
          item.tags,
          JSON.stringify(item.metrics ?? {}),
          item.isFeatured,
          item.sortOrder,
          item.visibility,
        ],
      );
    }
  }

  private normalizeWorkType(raw?: string, skillIds?: string[]): HeroPortfolioWorkType {
    const upper = (raw || '').trim().toUpperCase();
    if (VALID_WORK_TYPE_SET.has(upper)) return upper as HeroPortfolioWorkType;
    return (skillIds?.length ?? 0) >= 2 ? 'SYNERGY' : 'EXAMPLE';
  }

  private normalizeStringArray(values?: string[] | null): string[] {
    if (!Array.isArray(values)) return [];
    const unique = new Set<string>();
    for (const value of values) {
      const clean = String(value ?? '').trim();
      if (clean) unique.add(clean);
    }
    return Array.from(unique);
  }

  private normalizeGallerySource(raw?: unknown): HeroPortfolioGallerySource {
    const upper = String(raw ?? '').trim().toUpperCase();
    if (upper === 'SHOWCASE_ASSET' || upper === 'MEDIA_HUB' || upper === 'URL') {
      return upper;
    }
    return 'MEDIA_HUB';
  }

  private normalizeGallery(raw?: unknown): HeroPortfolioGalleryItemDto[] {
    if (!Array.isArray(raw)) return [];
    const seenUrls = new Set<string>();
    const items: HeroPortfolioGalleryItemDto[] = [];

    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const url = typeof obj.url === 'string' ? obj.url.trim() : '';
      if (!url || seenUrls.has(url)) continue;
      seenUrls.add(url);

      const id =
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim()
          : `gal-${crypto.randomUUID().slice(0, 10)}`;
      const thumbnailUrl =
        typeof obj.thumbnailUrl === 'string' && obj.thumbnailUrl.trim()
          ? obj.thumbnailUrl.trim()
          : url;
      const mediaAssetId =
        typeof obj.mediaAssetId === 'string' && obj.mediaAssetId.trim()
          ? obj.mediaAssetId.trim()
          : null;
      const showcaseAssetId =
        typeof obj.showcaseAssetId === 'string' && obj.showcaseAssetId.trim()
          ? obj.showcaseAssetId.trim()
          : null;
      const title =
        typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : null;
      const caption =
        typeof obj.caption === 'string' && obj.caption.trim() ? obj.caption.trim() : null;

      items.push({
        id,
        url,
        thumbnailUrl,
        mediaAssetId,
        showcaseAssetId,
        source: this.normalizeGallerySource(obj.source ?? (showcaseAssetId ? 'SHOWCASE_ASSET' : mediaAssetId ? 'MEDIA_HUB' : 'URL')),
        title,
        caption,
        isMain: Boolean(obj.isMain),
      });
    }

    if (items.length > 0) {
      const mainIdx = items.findIndex((i) => i.isMain);
      const targetIdx = mainIdx >= 0 ? mainIdx : 0;
      for (let i = 0; i < items.length; i += 1) {
        items[i].isMain = i === targetIdx;
      }
    }

    return items;
  }

  private mapRow(row: any): HeroPortfolioItemDto {
    const gallery = this.normalizeGallery(row.gallery);
    return {
      id: row.id,
      heroId: row.heroId,
      heroName: row.heroName ?? undefined,
      heroHandle: row.heroHandle ?? undefined,
      heroAvatarIcon: row.heroAvatarIcon ?? undefined,
      heroAvatarImageUrl: row.heroAvatarImageUrl ?? null,
      heroAccentColor: row.heroAccentColor ?? undefined,
      heroTower: (row.heroTower ?? null) as ArenaTower | null,
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle ?? null,
      description: row.description ?? null,
      workType: this.normalizeWorkType(row.workType),
      skillIds: Array.isArray(row.skillIds) ? row.skillIds : [],
      assetIds: Array.isArray(row.assetIds) ? row.assetIds : [],
      gallery,
      coverUrl: row.coverUrl ?? null,
      thumbnailUrl: row.thumbnailUrl ?? row.coverUrl ?? null,
      mediaAssetId: row.mediaAssetId ?? null,
      era: row.era ?? null,
      style: row.style ?? null,
      prompt: row.prompt ?? null,
      resultUrl: row.resultUrl ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      metrics: row.metrics && typeof row.metrics === 'object' ? row.metrics : {},
      isFeatured: Boolean(row.isFeatured),
      sortOrder: Number(row.sortOrder ?? 0),
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      createdByProfileId: row.createdByProfileId ?? null,
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
    };
  }

  private enrichMemoryItems(heroById: Map<string, any>): HeroPortfolioItemDto[] {
    return Array.from(this.memoryItems.values()).map((item) => {
      const hero = heroById.get(item.heroId);
      return {
        ...item,
        heroName: hero?.name,
        heroHandle: hero?.handle,
        heroAvatarIcon: hero?.avatarIcon,
        heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
        heroAccentColor: hero?.accentColor,
        heroTower: (hero?.tower ?? null) as ArenaTower | null,
      };
    });
  }

  async listPortfolio(query: ListPortfolioQuery = {}): Promise<HeroPortfolioItemDto[]> {
    const heroes = await this.heroesService.findAll();
    const heroById = new Map(heroes.map((h) => [h.id, h]));
    const heroByKey = new Map<string, (typeof heroes)[number]>();
    for (const h of heroes) {
      heroByKey.set(h.id.toLowerCase(), h);
      heroByKey.set(h.handle.toLowerCase(), h);
    }

    let items: HeroPortfolioItemDto[];
    try {
      const { rows } = await this.db.query(`
        SELECT
          p.id,
          p.hero_id AS "heroId",
          h.name AS "heroName",
          h.handle AS "heroHandle",
          h.avatar_icon AS "heroAvatarIcon",
          h.avatar_image_url AS "heroAvatarImageUrl",
          h.accent_color AS "heroAccentColor",
          h.tower AS "heroTower",
          p.slug,
          p.title,
          p.subtitle,
          p.description,
          p.work_type AS "workType",
          COALESCE(p.skill_ids, '{}'::text[]) AS "skillIds",
          COALESCE(p.asset_ids, '{}'::text[]) AS "assetIds",
          COALESCE(p.gallery, '[]'::jsonb) AS gallery,
          p.cover_url AS "coverUrl",
          p.thumbnail_url AS "thumbnailUrl",
          p.media_asset_id AS "mediaAssetId",
          p.era,
          p.style,
          p.prompt,
          p.result_url AS "resultUrl",
          COALESCE(p.tags, '{}'::text[]) AS tags,
          COALESCE(p.metrics, '{}'::jsonb) AS metrics,
          p.is_featured AS "isFeatured",
          p.sort_order AS "sortOrder",
          p.visibility,
          p.created_by_profile_id::text AS "createdByProfileId",
          p.created_at AS "createdAt",
          p.updated_at AS "updatedAt"
        FROM hero_portfolio_items p
        JOIN heroes h ON h.id = p.hero_id
        ORDER BY p.is_featured DESC, p.sort_order ASC, p.created_at DESC
      `);
      items = rows.length > 0 ? rows.map((r) => this.mapRow(r)) : this.enrichMemoryItems(heroById);
    } catch {
      items = this.enrichMemoryItems(heroById);
    }

    const rawHero = query.heroId?.trim().toLowerCase();
    const resolvedHero = rawHero ? heroByKey.get(rawHero) : undefined;
    const heroFilter = resolvedHero ? resolvedHero.id.toLowerCase() : rawHero;
    const skillFilter = query.skillId?.trim().toLowerCase();
    const workTypeFilter = query.workType?.trim().toUpperCase();
    const towerFilter = query.tower?.trim().toUpperCase();
    const eraFilter = query.era?.trim().toLowerCase();
    const search = query.search?.trim().toLowerCase();

    return items.filter((item) => {
      if (heroFilter && item.heroId.toLowerCase() !== heroFilter) return false;
      if (skillFilter && !item.skillIds.some((id) => id.toLowerCase() === skillFilter)) {
        return false;
      }
      if (workTypeFilter && workTypeFilter !== 'ALL' && item.workType !== workTypeFilter) {
        return false;
      }
      if (towerFilter && towerFilter !== 'ALL' && (item.heroTower || '').toUpperCase() !== towerFilter) {
        return false;
      }
      if (eraFilter && (item.era || '').toLowerCase() !== eraFilter) return false;
      if (query.featured && !item.isFeatured) return false;
      if (query.synergyOnly && item.skillIds.length < 2) return false;
      if (search) {
        const hero = heroById.get(item.heroId);
        const skillNames = (hero?.skills ?? [])
          .filter((s: any) => item.skillIds.includes(s.id))
          .map((s: any) => s.name);
        const hay = [
          item.title,
          item.subtitle,
          item.description,
          item.heroName,
          item.era,
          item.style,
          ...item.tags,
          ...item.skillIds,
          ...skillNames,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  async getPortfolioItem(idOrSlug: string): Promise<HeroPortfolioItemDto> {
    const clean = (idOrSlug || '').trim();
    if (!clean) throw new NotFoundException('Portfolio item ID is required.');
    const items = await this.listPortfolio();
    const match = items.find(
      (i) => i.id === clean || i.slug.toLowerCase() === clean.toLowerCase(),
    );
    if (!match) {
      throw new NotFoundException(`Работа портфолио '${idOrSlug}' не найдена.`);
    }
    return match;
  }

  async createPortfolioItem(
    dto: CreatePortfolioItemDto,
    caller?: HeroCallerContext,
  ): Promise<HeroPortfolioItemDto> {
    const hero = await this.heroesService.findOne(dto.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    const title = dto.title?.trim();
    if (!title) {
      throw new BadRequestException('Поле title обязательно для работы в портфолио.');
    }

    const skillIds = this.normalizeStringArray(dto.skillIds);
    let gallery = this.normalizeGallery(dto.gallery);
    const galleryAssetIds = gallery
      .map((g) => g.showcaseAssetId)
      .filter((id): id is string => Boolean(id));
    const assetIds = this.normalizeStringArray([...(dto.assetIds ?? []), ...galleryAssetIds]);

    let coverUrl = dto.coverUrl?.trim() || null;
    let thumbnailUrl = dto.thumbnailUrl?.trim() || coverUrl;
    let mediaAssetId = dto.mediaAssetId?.trim() || null;

    if (dto.dataBase64 && dto.dataBase64.trim()) {
      const uploadRes = await this.mediaSeasons.uploadMediaAttachment({
        dataBase64: dto.dataBase64,
        filename: dto.filename || `${hero.handle}-portfolio.png`,
        mimeType: dto.mimeType || 'image/png',
        caption: title,
        prompt: dto.prompt?.trim() || undefined,
        visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        folderPath: `universe/characters/${hero.id}/portfolio`,
        tags: [`character:${hero.id}`, 'portfolio', ...this.normalizeStringArray(dto.tags)],
      });
      coverUrl = uploadRes.attachment.url;
      thumbnailUrl = uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url;
      mediaAssetId = uploadRes.attachment.mediaAssetId || mediaAssetId;
      gallery = this.normalizeGallery([
        ...gallery.map((g) => ({ ...g, isMain: false })),
        {
          id: `gal-${crypto.randomUUID().slice(0, 10)}`,
          url: coverUrl,
          thumbnailUrl,
          mediaAssetId,
          source: 'MEDIA_HUB' as const,
          title,
          isMain: true,
        },
      ]);
    } else if (gallery.length > 0) {
      const main = gallery.find((g) => g.isMain) ?? gallery[0];
      coverUrl = main.url;
      thumbnailUrl = main.thumbnailUrl || main.url;
      mediaAssetId = main.mediaAssetId ?? null;
    } else if (mediaAssetId && !coverUrl) {
      const resolved = await this.mediaSeasons
        .resolveMediaHubAttachments([mediaAssetId], { trackUsage: false })
        .catch(() => []);
      if (resolved[0]) {
        coverUrl = resolved[0].url;
        thumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
      }
    }

    const id = `portfolio-${crypto.randomUUID().slice(0, 12)}`;
    const baseSlug = (dto.slug || `${hero.handle}-${title}`)
      .toLowerCase()
      .replace(/[^a-zа-яё0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    const slug = `${baseSlug || 'work'}-${crypto.randomUUID().slice(0, 5)}`;
    const now = new Date().toISOString();

    const record: HeroPortfolioItemDto = {
      id,
      heroId: hero.id,
      heroName: hero.name,
      heroHandle: hero.handle,
      heroAvatarIcon: hero.avatarIcon,
      heroAvatarImageUrl: hero.avatarImageUrl ?? null,
      heroAccentColor: hero.accentColor,
      heroTower: hero.tower ?? null,
      slug,
      title,
      subtitle: dto.subtitle?.trim() || null,
      description: dto.description?.trim() || null,
      workType: this.normalizeWorkType(dto.workType, skillIds),
      skillIds,
      assetIds,
      gallery,
      coverUrl,
      thumbnailUrl,
      mediaAssetId,
      era: dto.era?.trim() || null,
      style: dto.style?.trim() || null,
      prompt: dto.prompt?.trim() || null,
      resultUrl: dto.resultUrl?.trim() || null,
      tags: this.normalizeStringArray(dto.tags),
      metrics: dto.metrics && typeof dto.metrics === 'object' ? dto.metrics : {},
      isFeatured: Boolean(dto.isFeatured),
      sortOrder: Number.isFinite(dto.sortOrder) ? Number(dto.sortOrder) : 0,
      visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      createdByProfileId: caller?.profileId ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryItems.set(record.id, record);
    try {
      await this.db.query(
        `
          INSERT INTO hero_portfolio_items (
            id, hero_id, slug, title, subtitle, description,
            work_type, skill_ids, asset_ids, gallery,
            cover_url, thumbnail_url, media_asset_id,
            era, style, prompt, result_url,
            tags, metrics, is_featured, sort_order, visibility, created_by_profile_id
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10::jsonb,
            $11, $12, $13,
            $14, $15, $16, $17,
            $18, $19::jsonb, $20, $21, $22, $23::uuid
          )
        `,
        [
          record.id,
          record.heroId,
          record.slug,
          record.title,
          record.subtitle,
          record.description,
          record.workType,
          record.skillIds,
          record.assetIds,
          JSON.stringify(record.gallery ?? []),
          record.coverUrl,
          record.thumbnailUrl,
          record.mediaAssetId,
          record.era,
          record.style,
          record.prompt,
          record.resultUrl,
          record.tags,
          JSON.stringify(record.metrics),
          record.isFeatured,
          record.sortOrder,
          record.visibility,
          record.createdByProfileId,
        ],
      );
    } catch (err) {
      this.logger.warn(`DB insert hero_portfolio_items fallback: ${String(err)}`);
    }

    this.bus?.publish({
      domain: 'portfolio',
      event: 'created',
      payload: { item: record, heroId: hero.id },
      tags: ['portfolio', hero.id, ...record.skillIds],
      dedupKey: `portfolio:created:${record.id}`,
    });

    return record;
  }

  async updatePortfolioItem(
    idOrSlug: string,
    dto: UpdatePortfolioItemDto,
    caller?: HeroCallerContext,
  ): Promise<HeroPortfolioItemDto> {
    const existing = await this.getPortfolioItem(idOrSlug);
    const hero = await this.heroesService.findOne(existing.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    let nextGallery =
      dto.gallery !== undefined
        ? this.normalizeGallery(dto.gallery)
        : this.normalizeGallery(existing.gallery);

    let coverUrl = dto.coverUrl !== undefined ? dto.coverUrl?.trim() || null : existing.coverUrl;
    let thumbnailUrl =
      dto.thumbnailUrl !== undefined ? dto.thumbnailUrl?.trim() || null : existing.thumbnailUrl;
    let mediaAssetId =
      dto.mediaAssetId !== undefined ? dto.mediaAssetId?.trim() || null : existing.mediaAssetId;

    if (dto.dataBase64 && dto.dataBase64.trim()) {
      const uploadRes = await this.mediaSeasons.uploadMediaAttachment({
        dataBase64: dto.dataBase64,
        filename: dto.filename || `${hero.handle}-portfolio-update.png`,
        mimeType: dto.mimeType || 'image/png',
        caption: dto.title?.trim() || existing.title,
        prompt: dto.prompt?.trim() || undefined,
        visibility: dto.visibility === 'PRIVATE' ? 'PRIVATE' : existing.visibility,
        folderPath: `universe/characters/${hero.id}/portfolio`,
        tags: [`character:${hero.id}`, 'portfolio'],
      });
      coverUrl = uploadRes.attachment.url;
      thumbnailUrl = uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url;
      mediaAssetId = uploadRes.attachment.mediaAssetId || mediaAssetId;
      nextGallery = this.normalizeGallery([
        ...nextGallery.map((g) => ({ ...g, isMain: false })),
        {
          id: `gal-${crypto.randomUUID().slice(0, 10)}`,
          url: coverUrl,
          thumbnailUrl,
          mediaAssetId,
          source: 'MEDIA_HUB' as const,
          title: dto.title?.trim() || existing.title,
          isMain: true,
        },
      ]);
    } else if (dto.gallery !== undefined) {
      if (nextGallery.length > 0) {
        const main = nextGallery.find((g) => g.isMain) ?? nextGallery[0];
        coverUrl = main.url;
        thumbnailUrl = main.thumbnailUrl || main.url;
        mediaAssetId = main.mediaAssetId ?? null;
      } else if (dto.coverUrl === undefined) {
        coverUrl = null;
        thumbnailUrl = null;
        mediaAssetId = null;
      }
    } else if (mediaAssetId && dto.coverUrl === undefined) {
      const resolved = await this.mediaSeasons
        .resolveMediaHubAttachments([mediaAssetId], { trackUsage: false })
        .catch(() => []);
      if (resolved[0]) {
        coverUrl = resolved[0].url;
        thumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
      }
    }

    const nextSkillIds =
      dto.skillIds !== undefined ? this.normalizeStringArray(dto.skillIds) : existing.skillIds;
    const galleryAssetIds = nextGallery
      .map((g) => g.showcaseAssetId)
      .filter((id): id is string => Boolean(id));
    const baseAssetIds =
      dto.assetIds !== undefined ? this.normalizeStringArray(dto.assetIds) : existing.assetIds;
    const nextAssetIds = this.normalizeStringArray([...baseAssetIds, ...galleryAssetIds]);

    const updated: HeroPortfolioItemDto = {
      ...existing,
      title: dto.title !== undefined ? dto.title.trim() || existing.title : existing.title,
      subtitle: dto.subtitle !== undefined ? dto.subtitle?.trim() || null : existing.subtitle,
      description:
        dto.description !== undefined ? dto.description?.trim() || null : existing.description,
      workType:
        dto.workType !== undefined
          ? this.normalizeWorkType(dto.workType, nextSkillIds)
          : existing.workType,
      skillIds: nextSkillIds,
      assetIds: nextAssetIds,
      gallery: nextGallery,
      coverUrl,
      thumbnailUrl: thumbnailUrl ?? coverUrl,
      mediaAssetId,
      era: dto.era !== undefined ? dto.era?.trim() || null : existing.era,
      style: dto.style !== undefined ? dto.style?.trim() || null : existing.style,
      prompt: dto.prompt !== undefined ? dto.prompt?.trim() || null : existing.prompt,
      resultUrl: dto.resultUrl !== undefined ? dto.resultUrl?.trim() || null : existing.resultUrl,
      tags: dto.tags !== undefined ? this.normalizeStringArray(dto.tags) : existing.tags,
      metrics:
        dto.metrics !== undefined && dto.metrics && typeof dto.metrics === 'object'
          ? dto.metrics
          : existing.metrics,
      isFeatured: dto.isFeatured !== undefined ? Boolean(dto.isFeatured) : existing.isFeatured,
      sortOrder:
        dto.sortOrder !== undefined && Number.isFinite(dto.sortOrder)
          ? Number(dto.sortOrder)
          : existing.sortOrder,
      visibility:
        dto.visibility === 'PRIVATE' || dto.visibility === 'PUBLIC'
          ? dto.visibility
          : existing.visibility,
      updatedAt: new Date().toISOString(),
    };

    this.memoryItems.set(updated.id, updated);
    try {
      await this.db.query(
        `
          UPDATE hero_portfolio_items
          SET
            title = $2,
            subtitle = $3,
            description = $4,
            work_type = $5,
            skill_ids = $6,
            asset_ids = $7,
            gallery = $8::jsonb,
            cover_url = $9,
            thumbnail_url = $10,
            media_asset_id = $11,
            era = $12,
            style = $13,
            prompt = $14,
            result_url = $15,
            tags = $16,
            metrics = $17::jsonb,
            is_featured = $18,
            sort_order = $19,
            visibility = $20,
            updated_at = NOW()
          WHERE id = $1
        `,
        [
          updated.id,
          updated.title,
          updated.subtitle,
          updated.description,
          updated.workType,
          updated.skillIds,
          updated.assetIds,
          JSON.stringify(updated.gallery ?? []),
          updated.coverUrl,
          updated.thumbnailUrl,
          updated.mediaAssetId,
          updated.era,
          updated.style,
          updated.prompt,
          updated.resultUrl,
          updated.tags,
          JSON.stringify(updated.metrics),
          updated.isFeatured,
          updated.sortOrder,
          updated.visibility,
        ],
      );
    } catch (err) {
      this.logger.warn(`DB update hero_portfolio_items fallback: ${String(err)}`);
    }

    this.bus?.publish({
      domain: 'portfolio',
      event: 'updated',
      payload: { item: updated, heroId: hero.id },
      tags: ['portfolio', hero.id, ...updated.skillIds],
      dedupKey: `portfolio:updated:${updated.id}:${Date.now()}`,
    });

    return updated;
  }

  async deletePortfolioItem(
    idOrSlug: string,
    caller?: HeroCallerContext,
  ): Promise<{ ok: boolean; id: string }> {
    const existing = await this.getPortfolioItem(idOrSlug);
    const hero = await this.heroesService.findOne(existing.heroId);
    this.heroesService.assertCanMutateHero(hero, caller);

    this.memoryItems.delete(existing.id);
    try {
      await this.db.query(`DELETE FROM hero_portfolio_items WHERE id = $1`, [existing.id]);
    } catch (err) {
      this.logger.warn(`DB delete hero_portfolio_items fallback: ${String(err)}`);
    }
    return { ok: true, id: existing.id };
  }
}
