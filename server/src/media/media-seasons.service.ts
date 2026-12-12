import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  MediaAsset,
  MediaIngestRequest,
  MediaLifecycleAxon,
  MediaVisibility,
} from '@lemon/media-hub-neurons';
import {
  IngestSeasonNoteInput,
  NoteMediaAttachmentInput,
  NoteTodoItem,
  SeasonsApiClient,
  SeasonsCombinatorBridge,
  SeasonsMediaAxon,
} from '@lemon/seasons-neurons';
import { DatabaseService } from '../database/database.service';

export interface MediaUploadInputDto {
  filename: string;
  mimeType: string;
  dataBase64: string;
  caption?: string;
  prompt?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  folderPath?: string;
  tags?: string[];
}

export interface MediaBufferUploadInputDto {
  filename: string;
  mimeType?: string;
  buffer: Buffer;
  caption?: string;
  prompt?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  folderPath?: string;
  tags?: string[];
}

interface ResolvedAccountContext {
  seasonsUserId?: string;
  client: SeasonsApiClient;
  bridge: SeasonsCombinatorBridge;
  mediaAxon: SeasonsMediaAxon;
}

@Injectable()
export class MediaSeasonsService implements OnModuleDestroy {
  private readonly logger = new Logger(MediaSeasonsService.name);
  public readonly seasonsUrl: string;
  public readonly mediaHubUrl: string;
  private readonly defaultSeasonsToken: string;
  private readonly mediaHubApiKey?: string;
  private readonly mediaHubUsername: string;
  private readonly mediaHubPassword: string;
  private readonly localMediaDir: string;
  private mediaHubAuthInFlight: Promise<void> | null = null;
  private readonly defaultClient: SeasonsApiClient;
  private readonly defaultBridge: SeasonsCombinatorBridge;
  private readonly mediaAxon: MediaLifecycleAxon;
  private readonly defaultSeasonsMediaAxon: SeasonsMediaAxon;

  constructor(private readonly db: DatabaseService) {
    this.seasonsUrl = (process.env.LEMON_SEASONS_URL || 'http://127.0.0.1:3001').replace(/\/+$/, '');
    this.mediaHubUrl = (process.env.LEMON_MEDIA_HUB_URL || 'http://127.0.0.1:3005').replace(/\/+$/, '');
    this.defaultSeasonsToken =
      process.env.LEMON_SEASONS_TOKEN ||
      'lenta_adm_master_permanent_7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c';
    this.mediaHubApiKey = process.env.LEMON_MEDIA_HUB_API_KEY?.trim() || undefined;
    this.mediaHubUsername = process.env.LEMON_MEDIA_HUB_USERNAME?.trim() || 'admin';
    this.mediaHubPassword = process.env.LEMON_MEDIA_HUB_PASSWORD?.trim() || 'lemon_admin_change_me';
    this.localMediaDir = path.resolve(process.env.LEMON_MEDIA_LOCAL_DIR?.trim() || 'uploads/media');

    this.defaultClient = new SeasonsApiClient({
      baseUrl: this.seasonsUrl,
      token: this.defaultSeasonsToken,
    });

    this.defaultBridge = new SeasonsCombinatorBridge({
      seasons: this.defaultClient,
      defaultStreamSlug: 'lemon_universe',
      defaultPrivacy: 'private',
      bestEffortTelemetry: true,
    });

    this.mediaAxon = new MediaLifecycleAxon({
      baseUrl: this.mediaHubUrl,
      token: process.env.LEMON_MEDIA_HUB_TOKEN?.trim() || undefined,
      apiKey: this.mediaHubApiKey,
      folderPath: 'universe/characters',
      autoConnectSse: false,
    });

    this.defaultSeasonsMediaAxon = new SeasonsMediaAxon({
      bridge: this.defaultBridge,
      mediaAxon: this.mediaAxon,
      defaultFolderPath: 'universe/characters',
    });
  }

  onModuleDestroy(): void {
    this.mediaAxon.stop();
  }

  isDataUrl(value?: string | null): boolean {
    return typeof value === 'string' && /^data:[^;]+;base64,/i.test(value.trim());
  }

  normalizeMediaUrl(rawUrl?: string | null): string {
    const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!trimmed) return '';
    if (trimmed.startsWith('/api/media/')) return trimmed;
    const match = trimmed.match(/^https?:\/\/[^/]+(\/api\/media\/.*)$/i);
    return match ? match[1] : trimmed;
  }

  getMediaHubAuthHeaders(): Record<string, string> {
    return this.mediaAxon.apiClient.getAuthHeaders();
  }

  getLocalMediaFilePath(filename: string): string {
    const safeName = path.basename(filename);
    return path.join(this.localMediaDir, safeName);
  }

  async ensureMediaHubAuth(forceRefresh = false): Promise<void> {
    const headers = this.mediaAxon.apiClient.getAuthHeaders();
    if (!forceRefresh && (headers['X-Media-Api-Key'] || headers.Authorization)) {
      return;
    }
    if (this.mediaHubAuthInFlight) {
      return this.mediaHubAuthInFlight;
    }
    this.mediaHubAuthInFlight = (async () => {
      try {
        await this.mediaAxon.apiClient.loginAdmin(this.mediaHubUsername, this.mediaHubPassword);
      } catch (err) {
        this.logger.warn(
          `Media Hub admin login skipped: ${err instanceof Error ? err.message : String(err)}`,
        );
      } finally {
        this.mediaHubAuthInFlight = null;
      }
    })();
    return this.mediaHubAuthInFlight;
  }

  async checkSeasonsHealth(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${this.seasonsUrl}/api/health`, { signal: controller.signal });
      clearTimeout(timer);
      return res.ok;
    } catch {
      return false;
    }
  }

  private async resolveAccountContext(profileId?: string | null): Promise<ResolvedAccountContext> {
    if (!profileId) {
      return {
        seasonsUserId: undefined,
        client: this.defaultClient,
        bridge: this.defaultBridge,
        mediaAxon: this.defaultSeasonsMediaAxon,
      };
    }

    try {
      const { rows } = await this.db.query<{
        seasonsUserId: string | null;
        seasonsUserKey: string | null;
      }>(
        `SELECT seasons_user_id AS "seasonsUserId", seasons_user_key AS "seasonsUserKey" FROM profiles WHERE id = $1::uuid LIMIT 1`,
        [profileId],
      );
      const row = rows[0];
      const seasonsUserId = row?.seasonsUserId?.trim() || undefined;
      const customKey = row?.seasonsUserKey?.trim();
      if (!customKey) {
        return {
          seasonsUserId,
          client: this.defaultClient,
          bridge: this.defaultBridge,
          mediaAxon: this.defaultSeasonsMediaAxon,
        };
      }

      const client = new SeasonsApiClient({ baseUrl: this.seasonsUrl, token: customKey });
      const bridge = new SeasonsCombinatorBridge({
        seasons: client,
        defaultStreamSlug: 'lemon_universe',
        defaultPrivacy: 'private',
        bestEffortTelemetry: true,
      });
      const mediaAxon = new SeasonsMediaAxon({
        bridge,
        mediaAxon: this.mediaAxon,
        defaultFolderPath: 'universe/characters',
      });
      return { seasonsUserId, client, bridge, mediaAxon };
    } catch {
      return {
        seasonsUserId: undefined,
        client: this.defaultClient,
        bridge: this.defaultBridge,
        mediaAxon: this.defaultSeasonsMediaAxon,
      };
    }
  }

  private extensionForMime(mimeType: string, fallbackName: string): string {
    const cleanMime = mimeType.toLowerCase();
    if (cleanMime.includes('webp')) return '.webp';
    if (cleanMime.includes('jpeg') || cleanMime.includes('jpg')) return '.jpg';
    if (cleanMime.includes('png')) return '.png';
    if (cleanMime.includes('gif')) return '.gif';
    if (cleanMime.includes('svg')) return '.svg';
    if (cleanMime.includes('mpeg') || cleanMime.includes('mp3')) return '.mp3';
    if (cleanMime.includes('wav')) return '.wav';
    if (cleanMime.includes('ogg')) return '.ogg';
    if (cleanMime.includes('mp4') && cleanMime.startsWith('audio/')) return '.m4a';
    if (cleanMime.includes('m4a')) return '.m4a';
    if (cleanMime.includes('aac')) return '.aac';
    if (cleanMime.includes('flac')) return '.flac';
    if (cleanMime.includes('opus')) return '.opus';
    if (cleanMime.includes('webm')) return '.webm';
    if (cleanMime.includes('mp4')) return '.mp4';
    return path.extname(fallbackName) || '.bin';
  }

  private async saveLocalMediaFallback(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    caption?: string,
  ): Promise<NoteMediaAttachmentInput> {
    await fs.mkdir(this.localMediaDir, { recursive: true });
    const ext = this.extensionForMime(mimeType, filename);
    const storedName = `${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(this.localMediaDir, storedName), buffer);
    const localUrl = `/api/media/local/${storedName}`;
    const isImage = mimeType.toLowerCase().startsWith('image/');
    return {
      url: localUrl,
      ...(isImage ? { thumbnailUrl: localUrl } : {}),
      filename,
      mimeType,
      sizeBytes: buffer.byteLength,
      caption,
      isMain: true,
    };
  }

  private normalizeAttachmentUrls(attachment: NoteMediaAttachmentInput): NoteMediaAttachmentInput {
    const url = this.normalizeMediaUrl(attachment.url);
    const isNonImage = Boolean(
      attachment.mimeType &&
        (attachment.mimeType.toLowerCase().startsWith('audio/') ||
          attachment.mimeType.toLowerCase().startsWith('video/')),
    );
    const rawThumb = attachment.thumbnailUrl ? this.normalizeMediaUrl(attachment.thumbnailUrl) : '';
    const thumbnailUrl = isNonImage && rawThumb === url ? undefined : rawThumb || (isNonImage ? undefined : url);
    return { ...attachment, url, ...(thumbnailUrl ? { thumbnailUrl } : {}) };
  }

  async uploadMediaBuffer(input: MediaBufferUploadInputDto): Promise<{
    uploadedToHub: boolean;
    attachment: NoteMediaAttachmentInput;
  }> {
    const mimeType = input.mimeType?.trim() || 'image/png';
    const visibility: MediaVisibility = input.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
    const req: MediaIngestRequest = {
      file: input.buffer,
      filename: input.filename,
      mimeType,
      folderPath: input.folderPath || 'universe/characters',
      visibility,
      title: input.caption || input.filename,
      ...(input.prompt ? { prompt: input.prompt } : {}),
      tags: ['lemon-heroes', ...(input.tags || [])],
    };

    try {
      await this.ensureMediaHubAuth();
      let ingested;
      try {
        ingested = await this.mediaAxon.addMedia(req);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/401|403|unauthorized/i.test(msg)) {
          await this.ensureMediaHubAuth(true);
          ingested = await this.mediaAxon.addMedia(req);
        } else {
          throw err;
        }
      }

      let resolvedView: any;
      try {
        resolvedView = await this.mediaAxon.viewMedia({
          assetId: ingested.asset.id,
          trackUsage: false,
        });
      } catch {
        resolvedView = undefined;
      }

      const rawAttachment = this.defaultSeasonsMediaAxon.toNoteAttachment(ingested.asset, {
        isMain: true,
        caption: input.caption,
        resolvedView,
      });

      return {
        uploadedToHub: true,
        attachment: this.normalizeAttachmentUrls(rawAttachment),
      };
    } catch (err) {
      this.logger.warn(
        `Media Hub offline/unavailable, saving to local disk storage: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return {
        uploadedToHub: false,
        attachment: await this.saveLocalMediaFallback(input.buffer, input.filename, mimeType, input.caption),
      };
    }
  }

  async uploadMediaAttachment(input: MediaUploadInputDto): Promise<{
    uploadedToHub: boolean;
    attachment: NoteMediaAttachmentInput;
  }> {
    const dataUrlMatch = input.dataBase64.match(/^data:([^;]+);base64,/i);
    const cleanBase64 = input.dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    return this.uploadMediaBuffer({
      buffer,
      filename: input.filename,
      mimeType: dataUrlMatch?.[1] || input.mimeType || 'image/png',
      caption: input.caption,
      prompt: input.prompt,
      visibility: input.visibility,
      folderPath: input.folderPath,
      tags: input.tags,
    });
  }

  async queryHeroMediaHubAssets(
    heroId: string,
    opts?: { tag?: string; limit?: number },
  ): Promise<MediaAsset[]> {
    const cleanHeroId = heroId.trim();
    if (!cleanHeroId) return [];
    const folderPath = `universe/characters/${cleanHeroId}`;
    const limit = opts?.limit ?? 50;

    try {
      await this.ensureMediaHubAuth();
      const normalize = (items: MediaAsset[] | undefined): MediaAsset[] =>
        Array.isArray(items)
          ? items.map((item) => ({
              ...item,
              url: this.normalizeMediaUrl(item.url),
              thumbnailUrl: item.thumbnailUrl ? this.normalizeMediaUrl(item.thumbnailUrl) : item.thumbnailUrl,
            }))
          : [];

      const byFolder = await this.mediaAxon.apiClient.listAssets({
        folderPath,
        ...(opts?.tag ? { tag: opts.tag } : {}),
        limit,
      });
      if (Array.isArray(byFolder?.items) && byFolder.items.length > 0) {
        return normalize(byFolder.items);
      }

      const byTag = await this.mediaAxon.apiClient.listAssets({
        tag: opts?.tag || `character:${cleanHeroId}`,
        limit,
      });
      return normalize(byTag?.items);
    } catch {
      return [];
    }
  }

  async updateMediaHubMetadata(
    mediaAssetId: string,
    patch: { title?: string; description?: string; tags?: string[] },
  ): Promise<void> {
    const cleanId = mediaAssetId.trim();
    if (!cleanId) return;
    try {
      await this.ensureMediaHubAuth();
      await this.mediaAxon.apiClient.updateMetadata(cleanId, patch);
    } catch {
      // Best-effort sync to Media Hub
    }
  }

  async deleteMediaHubAsset(mediaAssetId: string): Promise<boolean> {
    const cleanId = mediaAssetId.trim();
    if (!cleanId) return false;
    try {
      await this.ensureMediaHubAuth();
      try {
        await this.mediaAxon.deleteMedia(cleanId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/401|403|unauthorized/i.test(msg)) {
          await this.ensureMediaHubAuth(true);
          await this.mediaAxon.deleteMedia(cleanId);
        } else if (/404|not found/i.test(msg)) {
          return true;
        } else {
          throw err;
        }
      }
      return true;
    } catch (err) {
      this.logger.warn(
        `Media Hub delete skipped for '${cleanId}': ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  async resolveMediaHubAttachments(
    mediaAssetIds: string[],
    opts?: { trackUsage?: boolean },
  ): Promise<NoteMediaAttachmentInput[]> {
    const uniqueIds = Array.from(new Set(mediaAssetIds.map((id) => id.trim()).filter(Boolean)));
    if (uniqueIds.length === 0) return [];

    await this.ensureMediaHubAuth();
    const attachments: NoteMediaAttachmentInput[] = [];
    for (let i = 0; i < uniqueIds.length; i++) {
      const assetId = uniqueIds[i];
      try {
        const view = await this.mediaAxon.viewMedia({
          assetId,
          trackUsage: opts?.trackUsage ?? true,
        });
        attachments.push(
          this.normalizeAttachmentUrls(
            this.defaultSeasonsMediaAxon.toNoteAttachment(view.asset, {
              isMain: i === 0,
              resolvedView: view,
            }),
          ),
        );
      } catch {
        // Skip unreachable asset
      }
    }
    return attachments;
  }

  async syncHeroPostToSeasons(input: {
    post: {
      id: string;
      heroId: string;
      postType: string;
      intent?: string;
      title?: string | null;
      text: string;
      moodEmoji?: string | null;
      tags?: string[];
      mediaAttachments?: NoteMediaAttachmentInput[];
      authorProfileId?: string | null;
      createdAt: string;
    };
    hero: { id: string; name: string; title?: string; tower?: string | null };
    vectorTags?: string[];
    todoList?: NoteTodoItem[];
  }): Promise<{ synced: boolean; noteId?: string; feedSlug: string; externalId: string; error?: string }> {
    const feedSlug = `character-${input.hero.id}`;
    const streamSlug = 'lemon_universe';
    const externalId = `character-view:${input.hero.id}:${input.post.id}`;
    const ctx = await this.resolveAccountContext(input.post.authorProfileId);
    const summaryText = input.post.text.replace(/\s+/g, ' ').trim();
    const title =
      input.post.title?.trim() || `${input.hero.name}: ${Array.from(summaryText).slice(0, 64).join('')}`;
    const mediaList = Array.isArray(input.post.mediaAttachments) ? input.post.mediaAttachments : [];
    const imageMediaList = mediaList.filter((m) => {
      const mime = (m.mimeType || '').toLowerCase();
      return !mime.startsWith('audio/') && !mime.startsWith('video/');
    });
    const existingAssetIds = mediaList
      .map((m) => m.mediaAssetId)
      .filter((id): id is string => Boolean(id));

    const tags = Array.from(
      new Set([
        ...(input.post.tags || []),
        ...(input.vectorTags || []),
        'lemon-heroes',
        'character-views',
        `actor:${input.hero.id}`,
        `character:${input.hero.id}`,
        ...(input.post.intent ? [`intent:${input.post.intent}`] : []),
        ...(input.hero.tower ? [`tower:${input.hero.tower.toLowerCase()}`] : []),
      ]),
    );

    try {
      await ctx.bridge
        .ensureTopology({
          streamSlug,
          streamTitle: '🌌 Lemon Universe',
          feeds: [
            {
              slug: feedSlug,
              title: `${input.hero.name} · Взгляды`,
              description: input.hero.title || undefined,
              icon: input.post.moodEmoji || '✨',
              privacy: 'private',
              hashtags: [`actor:${input.hero.id}`, 'character-views'],
            },
          ],
        })
        .catch(() => undefined);

      const ingestInput: IngestSeasonNoteInput = {
        externalId,
        title,
        content: input.post.text,
        summary: Array.from(summaryText).slice(0, 180).join(''),
        type:
          input.post.postType === 'action'
            ? 'DONE'
            : input.post.postType === 'proposal'
              ? 'EVENT'
              : 'SINGLE',
        privacy: 'private',
        ...(ctx.seasonsUserId ? { ownerUserId: ctx.seasonsUserId } : {}),
        status: 'PUBLISHED',
        feedSlug,
        streamSlug,
        author: input.hero.id,
        startDate: input.post.createdAt,
        icon: input.post.moodEmoji || '✨',
        tags,
        origin: 'CHARACTER_VIEW',
        ...(Array.isArray(input.todoList) && input.todoList.length > 0 ? { todoList: input.todoList } : {}),
        ...(imageMediaList.length > 0 ? { images: imageMediaList } : {}),
        ...(existingAssetIds.length > 0 ? { mediaAssetIds: existingAssetIds } : {}),
        metadata: {
          lemonHeroesKind: 'HeroPost',
          actorId: input.hero.id,
          actorName: input.hero.name,
          tower: input.hero.tower ?? null,
          heroPostId: input.post.id,
          vectorTags: input.vectorTags || [],
        },
      };

      const res =
        existingAssetIds.length > 0 || mediaList.length > 0
          ? await ctx.mediaAxon.ingestNoteWithMedia({ note: ingestInput, existingAssetIds })
          : await ctx.bridge.ingestNote(ingestInput);

      if (res.noteId) {
        await this.db
          .query(
            `UPDATE hero_posts
             SET seasons_note_id = $1,
                 seasons_feed_slug = $2,
                 seasons_synced_at = NOW()
             WHERE id = $3`,
            [res.noteId, feedSlug, input.post.id],
          )
          .catch(() => undefined);
      }

      return { synced: true, noteId: res.noteId, feedSlug, externalId };
    } catch (err) {
      return {
        synced: false,
        feedSlug,
        externalId,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async fetchHeroSeasonsFeed(heroId: string, opts?: { profileId?: string; limit?: number }) {
    try {
      const ctx = await this.resolveAccountContext(opts?.profileId);
      const page = await ctx.client.getFeedNotesPage(`character-${heroId.trim()}`, {
        limit: opts?.limit ?? 20,
      });
      return {
        connected: true,
        seasonsAccountId: ctx.seasonsUserId,
        ...page,
      };
    } catch (err) {
      return {
        connected: false,
        total: 0,
        limit: opts?.limit ?? 20,
        offset: 0,
        hasMore: false,
        items: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
