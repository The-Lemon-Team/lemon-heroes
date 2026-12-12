import crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import type {
  ArenaActorCardDto,
  CharacterDevelopmentVectorDto,
  CharacterShowcaseAssetDto,
  CharacterShowcaseResponseDto,
  CharacterViewNoteDto,
  CollectibleHeroCardDto,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
  HeroRelationDto,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
  StudioPromptEntryDto,
  StudioPromptsPageDto,
} from '@lemon/heroes-sdk';
import { CardsService } from '../cards/cards.service';
import { DatabaseService } from '../database/database.service';
import { HeroesBusService } from '../events/heroes-bus.service';
import { HeroCallerContext, HeroesService } from '../heroes/heroes.service';
import { MediaSeasonsService } from '../media/media-seasons.service';
import { PortfolioService } from '../portfolio/portfolio.service';
import { SocialService } from '../social/social.service';
import {
  CreateCharacterViewNoteDto,
  CreateShowcaseAssetDto,
  CreateShowcaseAssetsBatchDto,
  SetCharacterAvatarDto,
  UpdateShowcaseAssetDto,
} from './showcase.dto';

const VALID_SLOTS = new Set<ShowcaseAssetSlot>([
  'HERO_BANNER',
  'ATTENTION_HOOK',
  'VECTOR_EXAMPLE',
  'DECISION_CARD',
  'SKIN_ERA',
  'GALLERY',
]);

const VALID_INTENTS = new Set<ShowcaseAssetIntent>([
  'showcase',
  'support',
  'counter',
  'paradox',
  'summary',
]);

export interface HeroShowcaseExtendedResponseDto extends CharacterShowcaseResponseDto {
  cards: CollectibleHeroCardDto[];
  portfolio: HeroPortfolioItemDto[];
  relations: {
    outgoing: HeroRelationDto[];
    incoming: HeroRelationDto[];
    followersCount: number;
    followingCount: number;
  };
}

@Injectable()
export class ShowcaseService implements OnModuleInit {
  private readonly memoryAssets = new Map<string, CharacterShowcaseAssetDto[]>();
  private readonly deletedHubAssets = new Map<string, Set<string>>();

  constructor(
    private readonly db: DatabaseService,
    private readonly heroesService: HeroesService,
    private readonly mediaSeasons: MediaSeasonsService,
    private readonly cardsService: CardsService,
    private readonly socialService: SocialService,
    @Optional() private readonly bus?: HeroesBusService,
    @Optional() private readonly portfolioService?: PortfolioService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.socialService.reconcileOrphanedAssetAnnouncements().catch(() => undefined);
  }

  private normalizeSlot(raw?: string): ShowcaseAssetSlot {
    const upper = (raw || 'GALLERY').trim().toUpperCase() as ShowcaseAssetSlot;
    return VALID_SLOTS.has(upper) ? upper : 'GALLERY';
  }

  private normalizeIntent(raw?: string): ShowcaseAssetIntent {
    const lower = (raw || 'showcase').trim().toLowerCase() as ShowcaseAssetIntent;
    return VALID_INTENTS.has(lower) ? lower : 'showcase';
  }

  private normalizeVectorTag(raw?: string | null): string | null {
    const clean = (raw || '').trim().replace(/^#/, '').replace(/^vector:/i, '');
    return clean || null;
  }

  private mapAssetRow(row: any): CharacterShowcaseAssetDto {
    return {
      id: row.id,
      actorId: row.heroId,
      mediaAssetId: row.mediaAssetId ?? null,
      slot: this.normalizeSlot(row.slot),
      intent: this.normalizeIntent(row.intent),
      vectorTag: row.vectorTag ?? null,
      title: row.title ?? null,
      caption: row.caption ?? null,
      url: row.url,
      thumbnailUrl: row.thumbnailUrl ?? row.url ?? null,
      filename: row.filename ?? null,
      mimeType: row.mimeType ?? null,
      sourceAssetId: row.sourceAssetId ?? null,
      style: row.style ?? null,
      prompt: row.prompt ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      visibility: row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      sortOrder: Number(row.sortOrder ?? 0),
      usageCount: Number(row.usageCount ?? 0),
      source: 'SHOWCASE_DB',
      createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : new Date().toISOString(),
    };
  }

  async getShowcase(
    idOrHandle: string,
    opts?: {
      slot?: string;
      intent?: string;
      vectorTag?: string;
      includeSeasons?: boolean;
      profileId?: string;
    },
  ): Promise<HeroShowcaseExtendedResponseDto> {
    const hero = await this.heroesService.findOne(idOrHandle);
    const folderPath = `universe/characters/${hero.id}`;
    const seasonsFeedSlug = `character-${hero.id}`;

    const [dbAssets, hubAssets, deletedIds, posts, cards, portfolio, relations, seasonsFeed] = await Promise.all([
      this.listStoredAssets(hero.id),
      this.mediaSeasons.queryHeroMediaHubAssets(hero.id, { limit: 50 }).catch(() => []),
      this.listDeletedHubAssetIds(hero.id),
      this.socialService.listFeed({ heroId: hero.id, limit: 40 }),
      this.cardsService.listCards({ heroId: hero.id }),
      this.portfolioService ? this.portfolioService.listPortfolio({ heroId: hero.id }) : Promise.resolve([]),
      this.socialService.getRelations(hero.id),
      opts?.includeSeasons
        ? this.mediaSeasons.fetchHeroSeasonsFeed(hero.id, {
            profileId: opts.profileId,
            limit: 20,
          })
        : Promise.resolve({ connected: false, total: 0, items: [] }),
    ]);

    const knownMediaIds = new Set(
      dbAssets.map((a) => a.mediaAssetId).filter((id): id is string => Boolean(id)),
    );

    const mergedAssets: CharacterShowcaseAssetDto[] = [...dbAssets];
    for (const hubAsset of hubAssets) {
      if (knownMediaIds.has(hubAsset.id) || deletedIds.has(hubAsset.id)) continue;
      mergedAssets.push(this.mapHubAssetToShowcase(hero.id, hubAsset));
    }

    const views: CharacterViewNoteDto[] = posts.map((p) => ({
      id: p.id,
      boardId: `character-${hero.id}`,
      dateKey: p.createdAt.slice(0, 10),
      time: p.createdAt.slice(11, 16),
      type: p.postType,
      eventKind: p.eventKind,
      actorId: p.heroId,
      actorName: p.heroName,
      title: p.title,
      text: p.text,
      moodEmoji: p.moodEmoji,
      tags: p.tags,
      mediaAttachments: p.mediaAttachments,
      cardId: p.cardId ?? null,
      portfolioItemId: p.portfolioItemId ?? null,
      isPinnedToHero: p.isPinned,
      votesCount: p.reactions.reduce((acc, r) => acc + r.count, 0),
      seasonsNoteId: p.seasonsNoteId,
      seasonsSyncedAt: p.seasonsSyncedAt,
      createdAt: p.createdAt,
    }));

    const slotFilter = opts?.slot?.trim() ? this.normalizeSlot(opts.slot) : undefined;
    const intentFilter = opts?.intent?.trim() ? this.normalizeIntent(opts.intent) : undefined;
    const vectorFilter = this.normalizeVectorTag(opts?.vectorTag);

    const filteredAssets = mergedAssets.filter((asset) => {
      if (slotFilter && asset.slot !== slotFilter) return false;
      if (intentFilter && asset.intent !== intentFilter) return false;
      if (vectorFilter && asset.vectorTag !== vectorFilter && !asset.tags.includes(`vector:${vectorFilter}`)) {
        return false;
      }
      return true;
    });

    const filteredViews = vectorFilter
      ? views.filter(
          (v) =>
            v.tags.includes(`vector:${vectorFilter}`) ||
            v.tags.includes(vectorFilter) ||
            v.text.toLowerCase().includes(vectorFilter.toLowerCase()),
        )
      : views;

    const developmentVectors = this.buildDevelopmentVectors(hero, mergedAssets, views);
    const recommendedAssetIds = mergedAssets
      .filter((a) => a.slot === 'HERO_BANNER' || a.slot === 'DECISION_CARD' || a.slot === 'ATTENTION_HOOK')
      .slice(0, 6)
      .map((a) => a.mediaAssetId || a.id);

    const portfolioWorksBySkill: Record<
      string,
      Array<{ id: string; title: string; workType: HeroPortfolioWorkType }>
    > = {};
    for (const item of portfolio) {
      for (const skillId of item.skillIds) {
        const list = portfolioWorksBySkill[skillId] ?? [];
        list.push({ id: item.id, title: item.title, workType: item.workType });
        portfolioWorksBySkill[skillId] = list;
      }
    }

    return {
      actor: hero,
      folderPath,
      seasonsFeedSlug,
      assets: filteredAssets,
      portfolio,
      views: filteredViews,
      cards,
      relations: {
        outgoing: relations.outgoing,
        incoming: relations.incoming,
        followersCount: relations.followersCount,
        followingCount: relations.followingCount,
      },
      developmentVectors,
      seasonsFeed: {
        connected: Boolean(seasonsFeed.connected),
        total: Number(seasonsFeed.total ?? 0),
        items: Array.isArray(seasonsFeed.items) ? seasonsFeed.items : [],
        ...('error' in seasonsFeed && seasonsFeed.error ? { error: seasonsFeed.error } : {}),
      },
      agentBrief: {
        recommendedAssetIds,
        exampleDecisionsCount: views.filter((v) => v.type === 'proposal' || v.type === 'action').length,
        primarySkills: (hero.skills ?? [])
          .slice()
          .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) || b.level - a.level)
          .slice(0, 4)
          .map((s) => ({ id: s.id, name: s.name, category: s.category, level: s.level })),
        skillTags: Array.from(new Set((hero.skills ?? []).flatMap((s) => s.tags ?? []))).slice(0, 12),
        portfolioWorksBySkill,
        summaryPromptHint:
          `${hero.name} (${hero.tower ?? hero.category}): ${hero.paradoxPhilosophy} ` +
          `Ключевые скиллы: ${(hero.skills ?? []).map((s) => `${s.name} [${s.level}/5]`).join(', ') || 'не указаны'}. ` +
          `Работ в портфолио: ${portfolio.length}, ассетов: ${mergedAssets.length}, лор-карточек: ${cards.length}, постов: ${views.length}.`,
      },
    };
  }

  private async listDeletedHubAssetIds(heroId: string): Promise<Set<string>> {
    const ids = new Set<string>(this.deletedHubAssets.get(heroId) ?? []);
    try {
      await this.db.ensureSchema();
      const { rows } = await this.db.query<{ mediaAssetId: string }>(
        `SELECT media_asset_id AS "mediaAssetId" FROM hero_deleted_hub_assets WHERE hero_id = $1`,
        [heroId],
      );
      for (const row of rows) {
        if (row.mediaAssetId) ids.add(row.mediaAssetId);
      }
    } catch {
      // Fall back to in-memory hidden set when DB is offline
    }
    return ids;
  }

  private async markHubAssetDeleted(heroId: string, mediaAssetId: string): Promise<void> {
    const cleanId = mediaAssetId.trim();
    if (!cleanId) return;
    const hidden = this.deletedHubAssets.get(heroId) ?? new Set<string>();
    hidden.add(cleanId);
    this.deletedHubAssets.set(heroId, hidden);
    try {
      await this.db.ensureSchema();
      await this.db.query(
        `INSERT INTO hero_deleted_hub_assets (hero_id, media_asset_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [heroId, cleanId],
      );
    } catch {
      // Best-effort DB persistence
    }
  }

  private async unmarkHubAssetDeleted(heroId: string, mediaAssetId: string): Promise<void> {
    const cleanId = mediaAssetId.trim();
    if (!cleanId) return;
    this.deletedHubAssets.get(heroId)?.delete(cleanId);
    try {
      await this.db.ensureSchema();
      await this.db.query(
        `DELETE FROM hero_deleted_hub_assets WHERE hero_id = $1 AND media_asset_id = $2`,
        [heroId, cleanId],
      );
    } catch {
      // Best-effort DB persistence
    }
  }

  private async listStoredAssets(heroId: string): Promise<CharacterShowcaseAssetDto[]> {
    try {
      await this.db.ensureSchema();
      const { rows } = await this.db.query(
        `
          SELECT
            id,
            hero_id AS "heroId",
            media_asset_id AS "mediaAssetId",
            slot,
            intent,
            vector_tag AS "vectorTag",
            title,
            caption,
            url,
            thumbnail_url AS "thumbnailUrl",
            filename,
            mime_type AS "mimeType",
            source_asset_id AS "sourceAssetId",
            style,
            prompt,
            COALESCE(tags, '{}'::text[]) AS tags,
            visibility,
            sort_order AS "sortOrder",
            usage_count AS "usageCount",
            created_at AS "createdAt"
          FROM hero_showcase_assets
          WHERE hero_id = $1
          ORDER BY sort_order ASC, created_at DESC
        `,
        [heroId],
      );
      return rows.map((row) => this.mapAssetRow(row));
    } catch {
      return [...(this.memoryAssets.get(heroId) ?? [])];
    }
  }

  private buildDevelopmentVectors(
    hero: ArenaActorCardDto,
    assets: CharacterShowcaseAssetDto[],
    views: CharacterViewNoteDto[],
  ): CharacterDevelopmentVectorDto[] {
    const map = new Map<string, CharacterDevelopmentVectorDto>();

    const ensure = (
      rawTag: string,
      label: string,
      source: CharacterDevelopmentVectorDto['source'],
    ): CharacterDevelopmentVectorDto | null => {
      const key = rawTag.trim().toLowerCase();
      if (!key) return null;
      const existing = map.get(key);
      if (existing) return existing;
      const created: CharacterDevelopmentVectorDto = {
        tag: key,
        label: label.trim() || key,
        source,
        notesCount: 0,
        assetsCount: 0,
      };
      map.set(key, created);
      return created;
    };

    for (const view of views) {
      for (const tag of view.tags) {
        if (tag.startsWith('vector:')) {
          const clean = tag.slice(7);
          const item = ensure(clean, clean, 'NOTE');
          if (item) item.notesCount += 1;
        }
      }
    }

    for (const asset of assets) {
      if (asset.vectorTag) {
        const item = ensure(asset.vectorTag, asset.vectorTag, 'ASSET');
        if (item) item.assetsCount += 1;
      }
      for (const tag of asset.tags) {
        if (tag.startsWith('vector:')) {
          const clean = tag.slice(7);
          const item = ensure(clean, clean, 'ASSET');
          if (item && clean !== asset.vectorTag) item.assetsCount += 1;
        }
      }
    }

    if (map.size === 0) {
      for (const affinity of hero.affinities.slice(0, 4)) {
        ensure(affinity, affinity, 'AFFINITY');
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.notesCount + b.assetsCount - (a.notesCount + a.assetsCount),
    );
  }

  async addAsset(
    idOrHandle: string,
    dto: CreateShowcaseAssetDto,
    caller?: HeroCallerContext,
  ): Promise<CharacterShowcaseAssetDto> {
    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);
    const record = await this.createAssetRecord(hero, dto);

    void this.bus?.publish({
      domain: 'showcase',
      event: 'asset_added',
      dedupKey: `showcase:asset:${record.id}`,
      tags: ['showcase', `hero:${hero.id}`, ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: hero.id,
        heroName: hero.name,
        tower: hero.tower ?? null,
        asset: record,
      },
    });

    if (record.mediaAssetId) {
      await this.unmarkHubAssetDeleted(hero.id, record.mediaAssetId);
    }

    return record;
  }

  private async createAssetRecord(
    hero: ArenaActorCardDto,
    dto: CreateShowcaseAssetDto,
  ): Promise<CharacterShowcaseAssetDto> {

    const slot = this.normalizeSlot(dto.slot);
    const intent = this.normalizeIntent(dto.intent);
    const vectorTag = this.normalizeVectorTag(dto.vectorTag);
    const visibility: 'PUBLIC' | 'PRIVATE' = dto.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';

    const baseTags = Array.from(
      new Set([
        `character:${hero.id}`,
        'showcase',
        `slot:${slot.toLowerCase()}`,
        `intent:${intent}`,
        ...(vectorTag ? [`vector:${vectorTag}`] : []),
        ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : []),
        ...(Array.isArray(dto.tags) ? dto.tags : []),
      ]),
    );

    let url = dto.url?.trim() || '';
    let thumbnailUrl = dto.thumbnailUrl?.trim() || null;
    let filename = dto.filename?.trim() || null;
    let mimeType = dto.mimeType?.trim() || null;
    let mediaAssetId = dto.mediaAssetId?.trim() || null;

    const inlineDataUrl = dto.dataBase64?.trim() || (url.startsWith('data:') ? url : '');

    if (inlineDataUrl) {
      const resolvedMime =
        mimeType || inlineDataUrl.match(/^data:([^;]+);base64,/i)?.[1]?.toLowerCase() || 'image/png';
      const ext =
        resolvedMime === 'image/webp'
          ? 'webp'
          : resolvedMime === 'image/gif'
            ? 'gif'
            : resolvedMime === 'image/jpeg' || resolvedMime === 'image/jpg'
              ? 'jpg'
              : 'png';
      const uploadRes = await this.mediaSeasons.uploadMediaAttachment({
        filename: filename || `${hero.id}-${slot.toLowerCase()}-${Date.now()}.${ext}`,
        mimeType: resolvedMime,
        dataBase64: inlineDataUrl,
        caption: dto.caption || dto.title || `${hero.name} · ${slot}`,
        prompt: dto.prompt?.trim() || undefined,
        visibility,
        folderPath: `universe/characters/${hero.id}/showcase`,
        tags: baseTags,
      });
      url = uploadRes.attachment.url;
      thumbnailUrl = uploadRes.attachment.thumbnailUrl || uploadRes.attachment.url;
      filename = uploadRes.attachment.filename || filename;
      mimeType = uploadRes.attachment.mimeType || mimeType;
      mediaAssetId = uploadRes.attachment.mediaAssetId || mediaAssetId;
    } else if (mediaAssetId && !url) {
      const resolved = await this.mediaSeasons.resolveMediaHubAttachments([mediaAssetId], {
        trackUsage: false,
      });
      if (resolved[0]) {
        url = resolved[0].url;
        thumbnailUrl = resolved[0].thumbnailUrl || resolved[0].url;
        filename = resolved[0].filename || filename;
        mimeType = resolved[0].mimeType || mimeType;
      }
    }

    if (!url) {
      throw new BadRequestException('Необходимо передать dataBase64, url или существующий mediaAssetId.');
    }

    const isNonImage = Boolean(
      mimeType && (mimeType.toLowerCase().startsWith('audio/') || mimeType.toLowerCase().startsWith('video/')),
    );

    const record: CharacterShowcaseAssetDto = {
      id: `showcase-${crypto.randomUUID().slice(0, 12)}`,
      actorId: hero.id,
      mediaAssetId,
      slot,
      intent,
      vectorTag,
      title: dto.title?.trim() || filename || `${hero.name} · ${slot}`,
      caption: dto.caption?.trim() || null,
      url,
      thumbnailUrl: isNonImage ? (thumbnailUrl !== url ? thumbnailUrl : null) : thumbnailUrl || url,
      filename,
      mimeType,
      sourceAssetId: dto.sourceAssetId?.trim() || null,
      style: dto.style?.trim() || null,
      prompt: dto.prompt?.trim() || null,
      tags: baseTags,
      visibility,
      sortOrder: Number(dto.sortOrder ?? 0),
      usageCount: 0,
      source: 'SHOWCASE_DB',
      createdAt: new Date().toISOString(),
    };

    try {
      await this.db.ensureSchema();
      await this.db.query(
        `
          INSERT INTO hero_showcase_assets (
            id, hero_id, media_asset_id, slot, intent, vector_tag,
            title, caption, url, thumbnail_url, filename, mime_type,
            source_asset_id, style, prompt, tags, visibility, sort_order
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17, $18
          )
        `,
        [
          record.id,
          record.actorId,
          record.mediaAssetId,
          record.slot,
          record.intent,
          record.vectorTag,
          record.title,
          record.caption,
          record.url,
          record.thumbnailUrl,
          record.filename,
          record.mimeType,
          record.sourceAssetId,
          record.style,
          record.prompt,
          record.tags,
          record.visibility,
          record.sortOrder,
        ],
      );
    } catch {
      const existing = this.memoryAssets.get(hero.id) ?? [];
      this.memoryAssets.set(hero.id, [record, ...existing]);
    }

    if (record.mediaAssetId) {
      await this.unmarkHubAssetDeleted(hero.id, record.mediaAssetId);
    }

    return record;
  }

  async addAssetsBatch(
    idOrHandle: string,
    dto: CreateShowcaseAssetsBatchDto,
    caller?: HeroCallerContext,
  ): Promise<{ uploadedCount: number; assets: CharacterShowcaseAssetDto[] }> {
    const items = Array.isArray(dto.items) ? dto.items : [];
    if (items.length === 0) {
      throw new BadRequestException('Список items для загрузки ассетов не может быть пустым.');
    }

    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);

    const assets: CharacterShowcaseAssetDto[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const merged: CreateShowcaseAssetDto = {
        ...item,
        slot: item.slot ?? dto.defaultSlot,
        intent: item.intent ?? dto.defaultIntent,
        vectorTag: item.vectorTag ?? dto.defaultVectorTag,
        caption: item.caption ?? dto.defaultCaption,
        prompt: item.prompt ?? dto.defaultPrompt,
        visibility: item.visibility ?? dto.defaultVisibility,
        sortOrder: item.sortOrder ?? i,
      };
      assets.push(await this.createAssetRecord(hero, merged));
    }

    if (assets.length > 0) {
      void this.bus?.publish({
        domain: 'showcase',
        event: 'assets_batch_added',
        dedupKey: `showcase:batch:${hero.id}:${assets[0].id}`,
        tags: ['showcase', `hero:${hero.id}`, ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : [])],
        payload: {
          heroId: hero.id,
          heroName: hero.name,
          tower: hero.tower ?? null,
          assets,
        },
      });
    }

    return { uploadedCount: assets.length, assets };
  }

  private isAssetMatchingAvatar(
    avatarUrl: string | null | undefined,
    asset: Pick<CharacterShowcaseAssetDto, 'url' | 'thumbnailUrl' | 'mediaAssetId'> | null | undefined,
  ): boolean {
    const current = avatarUrl?.trim();
    if (!current || !asset) return false;
    if (current === asset.url?.trim() || (asset.thumbnailUrl && current === asset.thumbnailUrl.trim())) {
      return true;
    }
    const mediaId = asset.mediaAssetId?.trim();
    return Boolean(mediaId && current.includes(`/api/media/${mediaId}/`));
  }

  private mapHubAssetToShowcase(
    heroId: string,
    hubAsset: Awaited<ReturnType<MediaSeasonsService['queryHeroMediaHubAssets']>>[number],
  ): CharacterShowcaseAssetDto {
    const slotTag = hubAsset.tags.find((t) => t.startsWith('slot:'))?.slice(5);
    const intentTag = hubAsset.tags.find((t) => t.startsWith('intent:'))?.slice(7);
    const vectorFromTag = hubAsset.tags.find((t) => t.startsWith('vector:'))?.slice(7) ?? null;

    return {
      id: `hub-${hubAsset.id}`,
      actorId: heroId,
      mediaAssetId: hubAsset.id,
      slot: this.normalizeSlot(slotTag),
      intent: this.normalizeIntent(intentTag),
      vectorTag: vectorFromTag,
      title: hubAsset.title ?? hubAsset.filename,
      caption: hubAsset.description ?? hubAsset.userPrompt ?? null,
      url: hubAsset.url,
      thumbnailUrl: hubAsset.thumbnailUrl || hubAsset.url,
      filename: hubAsset.filename,
      mimeType: hubAsset.mimeType,
      sourceAssetId: hubAsset.sourceAssetId ?? null,
      style: hubAsset.style ?? null,
      prompt: hubAsset.prompt ?? null,
      tags: hubAsset.tags || [],
      visibility: hubAsset.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      sortOrder: 100,
      usageCount: hubAsset.usageCount ?? 0,
      source: 'MEDIA_HUB',
      createdAt: hubAsset.createdAt,
    };
  }

  async updateAsset(
    idOrHandle: string,
    assetRecordId: string,
    dto: UpdateShowcaseAssetDto,
    caller?: HeroCallerContext,
  ): Promise<CharacterShowcaseAssetDto> {
    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);

    const list = await this.listStoredAssets(hero.id);
    let current = list.find((a) => a.id === assetRecordId);
    let promotedFromHub = false;

    if (!current && assetRecordId.startsWith('hub-')) {
      const mediaId = assetRecordId.slice('hub-'.length);
      const hubAssets = await this.mediaSeasons.queryHeroMediaHubAssets(hero.id, { limit: 50 }).catch(() => []);
      const hubMatch = hubAssets.find((a) => a.id === mediaId);
      if (hubMatch) {
        current = {
          ...this.mapHubAssetToShowcase(hero.id, hubMatch),
          id: `showcase-${crypto.randomUUID().slice(0, 12)}`,
          source: 'SHOWCASE_DB',
        };
        promotedFromHub = true;
      }
    }

    if (!current) {
      throw new NotFoundException(`Ассет витрины '${assetRecordId}' для героя '${hero.id}' не найден.`);
    }

    const nextSlot = dto.slot !== undefined ? this.normalizeSlot(dto.slot) : current.slot;
    const nextIntent = dto.intent !== undefined ? this.normalizeIntent(dto.intent) : current.intent;
    const nextVectorTag =
      dto.vectorTag !== undefined ? this.normalizeVectorTag(dto.vectorTag) : current.vectorTag;

    const preservedTags = (current.tags || []).filter(
      (t) => !t.startsWith('slot:') && !t.startsWith('intent:') && !t.startsWith('vector:'),
    );
    const nextTags = Array.from(
      new Set([
        ...preservedTags,
        `slot:${nextSlot.toLowerCase()}`,
        `intent:${nextIntent}`,
        ...(nextVectorTag ? [`vector:${nextVectorTag}`] : []),
      ]),
    );

    const updated: CharacterShowcaseAssetDto = {
      ...current,
      slot: nextSlot,
      intent: nextIntent,
      vectorTag: nextVectorTag,
      title: dto.title !== undefined ? dto.title : current.title,
      caption: dto.caption !== undefined ? dto.caption : current.caption,
      prompt: dto.prompt !== undefined ? dto.prompt : current.prompt,
      sortOrder: dto.sortOrder !== undefined ? Number(dto.sortOrder) : current.sortOrder,
      tags: nextTags,
    };

    try {
      if (promotedFromHub) {
        await this.db.ensureSchema();
        await this.db.query(
          `
            INSERT INTO hero_showcase_assets (
              id, hero_id, media_asset_id, slot, intent, vector_tag,
              title, caption, url, thumbnail_url, filename, mime_type,
              source_asset_id, style, prompt, tags, visibility, sort_order
            ) VALUES (
              $1, $2, $3, $4, $5, $6,
              $7, $8, $9, $10, $11, $12,
              $13, $14, $15, $16, $17, $18
            )
          `,
          [
            updated.id,
            hero.id,
            updated.mediaAssetId,
            updated.slot,
            updated.intent,
            updated.vectorTag,
            updated.title,
            updated.caption,
            updated.url,
            updated.thumbnailUrl,
            updated.filename,
            updated.mimeType,
            updated.sourceAssetId,
            updated.style,
            updated.prompt,
            updated.tags,
            updated.visibility,
            updated.sortOrder,
          ],
        );
      } else {
        await this.db.query(
          `
            UPDATE hero_showcase_assets
            SET slot = $3,
                intent = $4,
                vector_tag = $5,
                title = $6,
                caption = $7,
                sort_order = $8,
                tags = $9,
                prompt = $10
            WHERE id = $1 AND hero_id = $2
          `,
          [
            updated.id,
            hero.id,
            updated.slot,
            updated.intent,
            updated.vectorTag,
            updated.title,
            updated.caption,
            updated.sortOrder,
            updated.tags,
            updated.prompt,
          ],
        );
      }
    } catch {
      const mem = this.memoryAssets.get(hero.id) ?? [];
      if (promotedFromHub) {
        this.memoryAssets.set(hero.id, [updated, ...mem]);
      } else {
        this.memoryAssets.set(
          hero.id,
          mem.map((item) => (item.id === updated.id ? updated : item)),
        );
      }
    }

    if (updated.mediaAssetId) {
      await this.unmarkHubAssetDeleted(hero.id, updated.mediaAssetId);
      void this.mediaSeasons.updateMediaHubMetadata(updated.mediaAssetId, {
        ...(dto.title !== undefined ? { title: updated.title ?? '' } : {}),
        ...(dto.caption !== undefined ? { description: updated.caption ?? '' } : {}),
        tags: updated.tags,
      });
    }

    return updated;
  }

  async deleteAsset(
    idOrHandle: string,
    assetRecordId: string,
    caller?: HeroCallerContext,
  ): Promise<{
    deleted: boolean;
    id: string;
    avatarCleared: boolean;
    nextAvatarImageUrl: string | null;
    removedPostsCount: number;
    updatedPostsCount: number;
  }> {
    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);

    const stored = await this.listStoredAssets(hero.id);
    let targetAsset = stored.find((a) => a.id === assetRecordId);

    if (assetRecordId.startsWith('hub-')) {
      const mediaId = assetRecordId.slice('hub-'.length);
      if (!targetAsset) {
        const hubAssets = await this.mediaSeasons.queryHeroMediaHubAssets(hero.id, { limit: 50 }).catch(() => []);
        const hubMatch = hubAssets.find((a) => a.id === mediaId);
        if (!hubMatch) {
          throw new NotFoundException(`Ассет витрины '${assetRecordId}' не найден.`);
        }
        targetAsset = this.mapHubAssetToShowcase(hero.id, hubMatch);
      }
      await this.markHubAssetDeleted(hero.id, mediaId);
      if (!stored.some((a) => a.mediaAssetId === mediaId)) {
        await this.mediaSeasons.deleteMediaHubAsset?.(mediaId).catch(() => false);
      }
    } else {
      let deletedInDb = false;
      try {
        const res = await this.db.query(
          `DELETE FROM hero_showcase_assets WHERE id = $1 AND hero_id = $2 RETURNING id`,
          [assetRecordId, hero.id],
        );
        if (res.rows.length === 0) {
          throw new NotFoundException(`Ассет витрины '${assetRecordId}' не найден.`);
        }
        deletedInDb = true;
      } catch (err) {
        if (err instanceof NotFoundException) throw err;
      }

      if (!deletedInDb) {
        const mem = this.memoryAssets.get(hero.id) ?? [];
        const existsInMem = mem.some((item) => item.id === assetRecordId);
        if (!existsInMem) {
          throw new NotFoundException(`Ассет витрины '${assetRecordId}' не найден.`);
        }
        this.memoryAssets.set(
          hero.id,
          mem.filter((item) => item.id !== assetRecordId),
        );
      }

      if (targetAsset?.mediaAssetId) {
        const remaining = await this.listStoredAssets(hero.id);
        const stillReferenced = remaining.some((a) => a.mediaAssetId === targetAsset!.mediaAssetId);
        if (!stillReferenced) {
          await this.markHubAssetDeleted(hero.id, targetAsset.mediaAssetId);
          await this.mediaSeasons.deleteMediaHubAsset?.(targetAsset.mediaAssetId).catch(() => false);
        }
      }
    }

    const avatarCleared = this.isAssetMatchingAvatar(hero.avatarImageUrl, targetAsset);
    if (avatarCleared) {
      await this.heroesService.setAvatarImageUrl(hero.id, null);
    }

    const cleanupRes = await this.socialService.cleanupAssetAnnouncementPosts({
      scope: 'showcase',
      heroId: hero.id,
      heroName: hero.name,
      assetId: assetRecordId,
      mediaAssetId: targetAsset?.mediaAssetId ?? null,
      url: targetAsset?.url ?? null,
      thumbnailUrl: targetAsset?.thumbnailUrl ?? null,
    });

    void this.bus?.publish({
      domain: 'showcase',
      event: 'asset_deleted',
      dedupKey: `showcase:asset-deleted:${hero.id}:${assetRecordId}:${Date.now()}`,
      tags: [
        'showcase',
        'asset-deleted',
        `hero:${hero.id}`,
        ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : []),
      ],
      payload: {
        heroId: hero.id,
        heroName: hero.name,
        tower: hero.tower ?? null,
        assetId: assetRecordId,
        mediaAssetId: targetAsset?.mediaAssetId ?? null,
        url: targetAsset?.url ?? null,
        thumbnailUrl: targetAsset?.thumbnailUrl ?? null,
      },
    });

    return {
      deleted: true,
      id: assetRecordId,
      avatarCleared,
      nextAvatarImageUrl: avatarCleared ? null : (hero.avatarImageUrl ?? null),
      removedPostsCount: cleanupRes.removedPostIds.length,
      updatedPostsCount: cleanupRes.updatedPostIds.length,
    };
  }

  async createViewNote(
    idOrHandle: string,
    dto: CreateCharacterViewNoteDto,
    caller?: HeroCallerContext,
  ) {
    const res = await this.socialService.createPost(
      {
        heroId: idOrHandle,
        title: dto.title,
        text: dto.text,
        postType: dto.type || 'thought',
        intent: 'showcase',
        moodEmoji: dto.moodEmoji,
        vectorTag: dto.vectorTag,
        tags: dto.tags,
        mediaAssetIds: dto.mediaAssetIds,
        isPinned: dto.pinToHero !== false,
        todoList: dto.todoList,
      },
      caller,
    );

    const p = res.post;
    const note: CharacterViewNoteDto = {
      id: p.id,
      boardId: `character-${p.heroId}`,
      dateKey: p.createdAt.slice(0, 10),
      time: p.createdAt.slice(11, 16),
      type: p.postType,
      eventKind: p.eventKind,
      actorId: p.heroId,
      actorName: p.heroName,
      title: p.title,
      text: p.text,
      moodEmoji: p.moodEmoji,
      tags: p.tags,
      mediaAttachments: p.mediaAttachments,
      cardId: p.cardId ?? null,
      portfolioItemId: p.portfolioItemId ?? null,
      isPinnedToHero: p.isPinned,
      votesCount: p.reactions.reduce((acc, r) => acc + r.count, 0),
      seasonsNoteId: p.seasonsNoteId,
      seasonsSyncedAt: p.seasonsSyncedAt,
      createdAt: p.createdAt,
    };

    return { note, seasonsSync: res.seasonsSync };
  }

  async setCharacterAvatar(
    idOrHandle: string,
    dto: SetCharacterAvatarDto,
    file?: { originalname?: string; mimetype?: string; buffer: Buffer },
    caller?: HeroCallerContext,
  ): Promise<{
    actorId: string;
    avatarImageUrl: string;
    mimeType?: string;
    sizeBytes?: number;
  }> {
    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);

    const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    const maxBinaryBytes = 15 * 1024 * 1024;

    let avatarImageUrl = dto?.url?.trim() || '';
    let mimeType = dto?.mimeType?.trim().toLowerCase() || undefined;
    let mediaAssetId: string | undefined;
    let sizeBytes: number | undefined;

    const inlineData = dto?.dataBase64?.trim() || (avatarImageUrl.startsWith('data:') ? avatarImageUrl : '');

    if (file?.buffer || inlineData) {
      let resolvedMime = (file?.mimetype || mimeType || 'image/png').toLowerCase();
      let buffer: Buffer;

      if (file?.buffer) {
        buffer = file.buffer;
      } else {
        const dataUrlMatch = inlineData.match(/^data:([^;]+);base64,/i);
        resolvedMime = (dataUrlMatch?.[1] || mimeType || 'image/png').toLowerCase();
        const cleanBase64 = inlineData.replace(/^data:[^;]+;base64,/, '');
        buffer = Buffer.from(cleanBase64, 'base64');
      }

      if (!allowedMimes.has(resolvedMime)) {
        throw new BadRequestException('Поддерживаются только PNG, JPG или WebP изображения для аватара.');
      }
      if (buffer.byteLength === 0) {
        throw new BadRequestException('Файл изображения пуст.');
      }
      if (buffer.byteLength > maxBinaryBytes) {
        throw new BadRequestException('Размер изображения аватара превышает лимит 15 МБ.');
      }

      const ext = resolvedMime === 'image/png' ? 'png' : resolvedMime === 'image/webp' ? 'webp' : 'jpg';
      const filename = file?.originalname?.trim() || dto?.filename?.trim() || `${hero.id}-avatar.${ext}`;
      const uploadOptions = {
        filename,
        mimeType: resolvedMime,
        caption: `${hero.name} · Real Avatar`,
        visibility: 'PUBLIC' as const,
        folderPath: `universe/characters/${hero.id}/avatar`,
        tags: [`character:${hero.id}`, 'real-avatar', 'showcase'],
      };
      const uploadRes = file?.buffer
        ? await this.mediaSeasons.uploadMediaBuffer({ ...uploadOptions, buffer })
        : await this.mediaSeasons.uploadMediaAttachment({
            ...uploadOptions,
            dataBase64: inlineData,
          });

      avatarImageUrl = uploadRes.attachment.url;
      mediaAssetId = uploadRes.attachment.mediaAssetId ?? undefined;
      mimeType = resolvedMime;
      sizeBytes = buffer.byteLength;
    } else if (dto?.showcaseAssetId?.trim()) {
      const targetId = dto.showcaseAssetId.trim();
      const assets = await this.listStoredAssets(hero.id);
      let found: Pick<CharacterShowcaseAssetDto, 'url' | 'mimeType' | 'mediaAssetId'> | undefined = assets.find(
        (a) => a.id === targetId || a.mediaAssetId === targetId,
      );
      if (!found && targetId.startsWith('hub-')) {
        const mediaId = targetId.slice('hub-'.length);
        const hubAssets = await this.mediaSeasons.queryHeroMediaHubAssets(hero.id, { limit: 50 }).catch(() => []);
        const hubMatch = hubAssets.find((a) => a.id === mediaId);
        if (hubMatch) {
          found = { url: hubMatch.url, mimeType: hubMatch.mimeType ?? null, mediaAssetId: hubMatch.id };
        }
      }
      if (!found) {
        throw new NotFoundException(`Ассет витрины '${targetId}' не найден для героя '${hero.id}'.`);
      }
      avatarImageUrl = found.url;
      mediaAssetId = found.mediaAssetId ?? undefined;
      mimeType = found.mimeType ?? undefined;
    }

    if (!avatarImageUrl) {
      throw new BadRequestException('Передайте файл, dataBase64 (PNG/JPG/WebP), url или showcaseAssetId.');
    }

    await this.heroesService.setAvatarImageUrl(hero.id, avatarImageUrl);

    void this.bus?.publish({
      domain: 'hero',
      event: 'avatar_updated',
      dedupKey: `hero:avatar:${hero.id}:${Date.now()}`,
      tags: ['hero', 'avatar', ...(hero.tower ? [`tower:${hero.tower.toLowerCase()}`] : [])],
      payload: {
        heroId: hero.id,
        name: hero.name,
        tower: hero.tower ?? null,
        avatarImageUrl,
        ...(mediaAssetId ? { mediaAssetId } : {}),
        mimeType: mimeType ?? 'image/png',
      },
    });

    return {
      actorId: hero.id,
      avatarImageUrl,
      ...(mimeType ? { mimeType } : {}),
      ...(sizeBytes !== undefined ? { sizeBytes } : {}),
    };
  }

  async deleteCharacterAvatar(
    idOrHandle: string,
    caller?: HeroCallerContext,
  ): Promise<{ actorId: string; avatarImageUrl: null; deleted: boolean }> {
    const hero = await this.heroesService.findOne(idOrHandle);
    this.heroesService.assertCanMutateHero(hero, caller);
    await this.heroesService.setAvatarImageUrl(hero.id, null);
    return { actorId: hero.id, avatarImageUrl: null, deleted: true };
  }

  async listStudioPrompts(query?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptEntryDto[]> {
    const all = await this.buildFilteredStudioPrompts(query);
    if (query?.limit === undefined && query?.offset === undefined) {
      return all;
    }
    const offset = Math.max(0, Math.floor(Number(query?.offset ?? 0) || 0));
    if (query?.limit === undefined) {
      return all.slice(offset);
    }
    const limit = Math.min(200, Math.max(1, Math.floor(Number(query.limit) || 12)));
    return all.slice(offset, offset + limit);
  }

  async listStudioPromptsPage(query?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptsPageDto> {
    const all = await this.buildFilteredStudioPrompts(query);
    const total = all.length;
    const rawLimit = Number(query?.limit ?? 12);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 12;
    const rawOffset = Number(query?.offset ?? 0);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const items = all.slice(offset, offset + limit);
    return {
      items,
      total,
      limit,
      offset,
      hasMore: offset + items.length < total,
    };
  }

  private async buildFilteredStudioPrompts(query?: {
    heroId?: string;
    search?: string;
  }): Promise<StudioPromptEntryDto[]> {
    const [heroes, cards] = await Promise.all([
      this.heroesService.findAll(),
      this.cardsService.listCards(),
    ]);
    const heroMap = new Map(heroes.map((h) => [h.id, h]));

    const dbAssets: CharacterShowcaseAssetDto[] = [];
    try {
      const { rows } = await this.db.query(
        `
          SELECT
            id, hero_id AS "heroId", media_asset_id AS "mediaAssetId",
            slot, intent, vector_tag AS "vectorTag", title, caption, url,
            thumbnail_url AS "thumbnailUrl", filename, mime_type AS "mimeType",
            source_asset_id AS "sourceAssetId", style, prompt,
            COALESCE(tags, '{}'::text[]) AS tags, visibility,
            sort_order AS "sortOrder",
            usage_count AS "usageCount", created_at AS "createdAt"
          FROM hero_showcase_assets
          WHERE prompt IS NOT NULL AND BTRIM(prompt) <> ''
          ORDER BY usage_count DESC, created_at DESC
        `,
      );
      for (const row of rows) {
        dbAssets.push(this.mapAssetRow(row));
      }
    } catch {
      for (const list of this.memoryAssets.values()) {
        for (const a of list) {
          if (a.prompt?.trim()) dbAssets.push(a);
        }
      }
    }

    const entries: StudioPromptEntryDto[] = [];

    for (const asset of dbAssets) {
      if (!asset.prompt?.trim()) continue;
      const hero = heroMap.get(asset.actorId);
      entries.push({
        id: `prompt-asset-${asset.id}`,
        heroId: asset.actorId,
        heroName: hero?.name || asset.actorId,
        heroHandle: hero?.handle || asset.actorId,
        heroAvatarIcon: hero?.avatarIcon || 'person',
        heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
        tower: hero?.tower ?? null,
        title: asset.title || `${hero?.name || asset.actorId} · ${asset.slot}`,
        prompt: asset.prompt.trim(),
        style: asset.style,
        slot: asset.slot,
        resultUrl: asset.url,
        resultThumbnailUrl: asset.thumbnailUrl || asset.url,
        resultMimeType: asset.mimeType,
        usageCount: asset.usageCount,
        source: 'SHOWCASE_ASSET',
        createdAt: asset.createdAt,
      });
    }

    for (const card of cards) {
      if (!card.prompt?.trim()) continue;
      const hero = heroMap.get(card.heroId);
      entries.push({
        id: `prompt-card-${card.id}`,
        heroId: card.heroId,
        heroName: hero?.name || card.heroName || card.heroId,
        heroHandle: hero?.handle || card.heroId,
        heroAvatarIcon: hero?.avatarIcon || card.heroAvatarIcon || 'person',
        heroAvatarImageUrl: hero?.avatarImageUrl ?? card.heroAvatarImageUrl ?? null,
        tower: card.tower ?? hero?.tower ?? null,
        title: card.title,
        prompt: card.prompt.trim(),
        style: card.style,
        slot: 'CARD',
        resultUrl: card.artworkUrl,
        resultThumbnailUrl: card.thumbnailUrl || card.artworkUrl,
        resultMimeType: card.artworkUrl ? 'image/png' : null,
        usageCount: card.artworkUrl ? 3 : 1,
        source: 'HERO_CARD',
        createdAt: card.createdAt,
      });
    }

    const library = await this.loadPromptLibraryJson();
    for (const item of library.characters ?? []) {
      const hero = heroMap.get(item.actorId);
      const matchingCard = cards.find((c) => c.heroId === item.actorId && c.artworkUrl);
      if (item.promptA_avatar_1x1) {
        entries.push({
          id: `lib-avatar-${item.actorId}`,
          heroId: item.actorId,
          heroName: hero?.name || item.name,
          heroHandle: hero?.handle || item.handle,
          heroAvatarIcon: hero?.avatarIcon || 'person',
          heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
          tower: hero?.tower ?? null,
          title: `${hero?.name || item.name} · Аватар (1:1)`,
          prompt: item.promptA_avatar_1x1,
          style: library.styleReference || 'Arcane / Spider-Verse',
          slot: 'AVATAR_PROMPT',
          resultUrl: hero?.avatarImageUrl ?? null,
          resultThumbnailUrl: hero?.avatarImageUrl ?? null,
          resultMimeType: hero?.avatarImageUrl ? 'image/png' : null,
          usageCount: hero?.avatarImageUrl ? 3 : 0,
          source: 'PROMPT_LIBRARY',
          createdAt: '2026-11-29T00:00:00.000Z',
        });
      }
      if (item.promptB_card_3x4) {
        entries.push({
          id: `lib-card-${item.actorId}`,
          heroId: item.actorId,
          heroName: hero?.name || item.name,
          heroHandle: hero?.handle || item.handle,
          heroAvatarIcon: hero?.avatarIcon || 'person',
          heroAvatarImageUrl: hero?.avatarImageUrl ?? null,
          tower: hero?.tower ?? null,
          title: `${hero?.name || item.name} · Коллекционная карточка (3:4)`,
          prompt: item.promptB_card_3x4,
          style: library.styleReference || 'Arcane / Spider-Verse',
          slot: 'CARD_PROMPT',
          resultUrl: matchingCard?.artworkUrl ?? null,
          resultThumbnailUrl: matchingCard?.thumbnailUrl ?? matchingCard?.artworkUrl ?? null,
          resultMimeType: matchingCard?.artworkUrl ? 'image/png' : null,
          usageCount: matchingCard ? 2 : 0,
          source: 'PROMPT_LIBRARY',
          createdAt: '2026-11-29T00:00:00.000Z',
        });
      }
    }

    const heroFilter = query?.heroId?.trim().toLowerCase();
    const search = query?.search?.trim().toLowerCase();

    return entries
      .filter((entry) => {
        if (
          heroFilter &&
          heroFilter !== 'all' &&
          entry.heroId.toLowerCase() !== heroFilter &&
          entry.heroHandle.toLowerCase() !== heroFilter
        ) {
          return false;
        }
        if (search) {
          const hay = [entry.title, entry.prompt, entry.heroName, entry.style ?? '']
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (Boolean(a.resultUrl) !== Boolean(b.resultUrl)) return a.resultUrl ? -1 : 1;
        return b.usageCount - a.usageCount;
      });
  }

  private async loadPromptLibraryJson(): Promise<{
    styleReference?: string;
    characters?: Array<{
      actorId: string;
      handle: string;
      name: string;
      promptA_avatar_1x1?: string;
      promptB_card_3x4?: string;
    }>;
  }> {
    const candidates = [
      path.resolve(process.cwd(), 'prompts/hero-cards/prompts.json'),
      path.resolve(process.cwd(), '../prompts/hero-cards/prompts.json'),
      path.resolve(__dirname, '../../../prompts/hero-cards/prompts.json'),
      path.resolve(__dirname, '../../../../prompts/hero-cards/prompts.json'),
    ];
    for (const filePath of candidates) {
      try {
        const raw = await fs.readFile(filePath, 'utf-8');
        return JSON.parse(raw);
      } catch {
        // try next candidate
      }
    }
    return { characters: [] };
  }
}
