import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ActorSkillDto,
  CharacterShowcaseAssetDto,
  CharacterShowcaseResponseDto,
  CharacterViewNoteDto,
  CollectibleHeroCardDto,
  CreatePortfolioItemInput,
  HeroPortfolioItemDto,
  HeroRelationDto,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
  UpdatePortfolioItemInput,
} from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';
import { registerRealHeroAvatar } from '../../shared/components/actor-avatar.component';
import { HeroesApiService } from './heroes-api.service';
import { ProfileService } from './profile.service';

export interface HeroShowcaseExtendedPayload extends CharacterShowcaseResponseDto {
  cards: CollectibleHeroCardDto[];
  portfolio?: HeroPortfolioItemDto[];
  relations: {
    outgoing: HeroRelationDto[];
    incoming: HeroRelationDto[];
    followersCount: number;
    followingCount: number;
  };
}

export interface CreateShowcaseAssetRequest {
  mediaAssetId?: string;
  slot: ShowcaseAssetSlot;
  intent: ShowcaseAssetIntent;
  vectorTag?: string;
  title?: string;
  caption?: string;
  url?: string;
  thumbnailUrl?: string;
  filename?: string;
  mimeType?: string;
  dataBase64?: string;
  file?: File;
  style?: string;
  prompt?: string;
}

export interface UpdateShowcaseAssetRequest {
  slot?: ShowcaseAssetSlot;
  intent?: ShowcaseAssetIntent;
  vectorTag?: string | null;
  title?: string | null;
  caption?: string | null;
  prompt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CharacterShowcaseService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(HeroesApiService);
  private readonly profile = inject(ProfileService);
  private readonly base = `${environment.apiUrl}/heroes`;

  readonly showcase = signal<HeroShowcaseExtendedPayload | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly submitting = signal<boolean>(false);
  readonly deletingAssetId = signal<string | null>(null);
  readonly updatingAssetId = signal<string | null>(null);
  readonly busyViewId = signal<string | null>(null);
  readonly settingAvatarUrl = signal<string | null>(null);
  readonly uploadProgress = signal<{ done: number; total: number } | null>(null);
  private activeRequestSeq = 0;

  clearShowcase(): void {
    this.activeRequestSeq += 1;
    this.showcase.set(null);
    this.error.set(null);
    this.loading.set(false);
  }

  async loadShowcase(
    heroIdOrHandle: string,
    opts?: { includeSeasons?: boolean; vectorTag?: string },
  ): Promise<void> {
    const cleanKey = heroIdOrHandle.trim().toLowerCase();
    const current = this.showcase();
    const isSame =
      Boolean(current) &&
      (current!.actor.id.toLowerCase() === cleanKey ||
        current!.actor.handle.toLowerCase() === cleanKey);
    if (!isSame) this.showcase.set(null);

    const seq = ++this.activeRequestSeq;
    this.loading.set(true);
    this.error.set(null);
    try {
      let params = new HttpParams();
      if (opts?.includeSeasons) params = params.set('includeSeasons', 'true');
      if (opts?.vectorTag) params = params.set('vectorTag', opts.vectorTag);

      const data = await firstValueFrom(
        this.http.get<HeroShowcaseExtendedPayload>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/showcase`,
          { params, headers: this.profile.authHeaders() },
        ),
      );
      if (seq !== this.activeRequestSeq) return;
      if (data.actor?.avatarImageUrl) {
        registerRealHeroAvatar(data.actor.id, data.actor.avatarImageUrl);
        registerRealHeroAvatar(data.actor.avatarIcon, data.actor.avatarImageUrl);
      }
      this.showcase.set(data);
    } catch (err) {
      if (seq !== this.activeRequestSeq) return;
      this.error.set(err instanceof Error ? err.message : 'Не удалось загрузить витрину героя.');
    } finally {
      if (seq === this.activeRequestSeq) this.loading.set(false);
    }
  }

  private async prepareAssetPayload(
    heroIdOrHandle: string,
    item: CreateShowcaseAssetRequest,
  ): Promise<CreateShowcaseAssetRequest> {
    if (!item.file) {
      const { file: _ignored, ...rest } = item;
      return rest;
    }
    const res = await this.api.uploadMediaFile(item.file, {
      filename: item.filename || item.file.name,
      folderPath: `universe/characters/${heroIdOrHandle}/showcase`,
      caption: item.caption || item.title || item.file.name,
      prompt: item.prompt,
      visibility: 'PUBLIC',
      tags: ['showcase', `character:${heroIdOrHandle}`, `slot:${item.slot.toLowerCase()}`],
    });
    const { file: _file, dataBase64: _b64, ...rest } = item;
    return {
      ...rest,
      mediaAssetId: res.attachment.mediaAssetId ?? item.mediaAssetId,
      url: res.attachment.url,
      thumbnailUrl: res.attachment.thumbnailUrl || res.attachment.url,
      filename: res.attachment.filename || item.filename || item.file.name,
      mimeType: res.attachment.mimeType || item.mimeType || item.file.type,
    };
  }

  async addAsset(heroIdOrHandle: string, payload: CreateShowcaseAssetRequest): Promise<CharacterShowcaseAssetDto> {
    this.submitting.set(true);
    try {
      const prepared = await this.prepareAssetPayload(heroIdOrHandle, payload);
      const created = await firstValueFrom(
        this.http.post<CharacterShowcaseAssetDto>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/showcase/assets`,
          prepared,
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
      return created;
    } finally {
      this.submitting.set(false);
    }
  }

  async addAssetsBatch(
    heroIdOrHandle: string,
    items: CreateShowcaseAssetRequest[],
  ): Promise<CharacterShowcaseAssetDto[]> {
    if (items.length === 0) return [];
    if (items.length === 1) return [await this.addAsset(heroIdOrHandle, items[0])];

    this.submitting.set(true);
    this.uploadProgress.set({ done: 0, total: items.length });
    try {
      const prepared: CreateShowcaseAssetRequest[] = [];
      for (let i = 0; i < items.length; i++) {
        prepared.push(await this.prepareAssetPayload(heroIdOrHandle, items[i]));
        this.uploadProgress.set({ done: i + 1, total: items.length });
      }
      const res = await firstValueFrom(
        this.http.post<{ uploadedCount: number; assets: CharacterShowcaseAssetDto[] }>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/showcase/assets/batch`,
          { items: prepared },
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
      return res.assets ?? [];
    } finally {
      this.submitting.set(false);
      this.uploadProgress.set(null);
    }
  }

  async updateAsset(
    heroIdOrHandle: string,
    assetId: string,
    payload: UpdateShowcaseAssetRequest,
  ): Promise<CharacterShowcaseAssetDto> {
    this.updatingAssetId.set(assetId);
    this.submitting.set(true);
    try {
      const updated = await firstValueFrom(
        this.http.patch<CharacterShowcaseAssetDto>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/showcase/assets/${encodeURIComponent(assetId)}`,
          payload,
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle);
      return updated;
    } finally {
      this.updatingAssetId.set(null);
      this.submitting.set(false);
    }
  }

  async deleteAsset(
    heroIdOrHandle: string,
    assetId: string,
  ): Promise<{ deleted: boolean; avatarCleared?: boolean; nextAvatarImageUrl?: string | null }> {
    this.deletingAssetId.set(assetId);
    this.submitting.set(true);
    try {
      const currentActor = this.showcase()?.actor;
      const res = await firstValueFrom(
        this.http.delete<{
          deleted: boolean;
          id: string;
          avatarCleared?: boolean;
          nextAvatarImageUrl?: string | null;
        }>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/showcase/assets/${encodeURIComponent(assetId)}`,
          { headers: this.profile.authHeaders() },
        ),
      );
      if (res?.avatarCleared && currentActor) {
        const nextUrl = res.nextAvatarImageUrl ?? null;
        registerRealHeroAvatar(currentActor.id, nextUrl);
        if (currentActor.avatarIcon) {
          registerRealHeroAvatar(currentActor.avatarIcon, nextUrl);
        }
        this.api.updateHeroAvatar(currentActor.id, nextUrl);
      }
      await this.loadShowcase(heroIdOrHandle);
      return res;
    } finally {
      this.deletingAssetId.set(null);
      this.submitting.set(false);
    }
  }

  async publishViewNote(
    heroIdOrHandle: string,
    payload: {
      title?: string;
      text: string;
      type?: 'thought' | 'action' | 'proposal';
      moodEmoji?: string;
      vectorTag?: string;
      mediaAssetIds?: string[];
      pinToHero?: boolean;
    },
  ): Promise<void> {
    this.submitting.set(true);
    try {
      await firstValueFrom(
        this.http.post(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/views`,
          payload,
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
    } finally {
      this.submitting.set(false);
    }
  }

  async togglePinViewNote(heroIdOrHandle: string, note: CharacterViewNoteDto): Promise<void> {
    this.busyViewId.set(note.id);
    try {
      await this.api.updatePost(note.id, { isPinned: !note.isPinnedToHero });
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
    } finally {
      this.busyViewId.set(null);
    }
  }

  async deleteViewNote(heroIdOrHandle: string, postId: string): Promise<void> {
    this.busyViewId.set(postId);
    try {
      await this.api.deletePost(postId);
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
    } finally {
      this.busyViewId.set(null);
    }
  }

  async setAvatar(
    heroIdOrHandle: string,
    payload: { url?: string; dataBase64?: string; filename?: string; mimeType?: string; file?: Blob | File; showcaseAssetId?: string },
  ): Promise<{ actorId: string; avatarImageUrl: string }> {
    this.submitting.set(true);
    this.settingAvatarUrl.set(payload.url?.trim() || '__upload__');
    try {
      let body: any = payload;
      if (payload.file) {
        const form = new FormData();
        form.append('file', payload.file, payload.filename || `${heroIdOrHandle}-avatar.webp`);
        if (payload.mimeType) form.append('mimeType', payload.mimeType);
        body = form;
      }
      const res = await firstValueFrom(
        this.http.post<{ actorId: string; avatarImageUrl: string }>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/avatar`,
          body,
          { headers: this.profile.authHeaders() },
        ),
      );
      const currentActor = this.showcase()?.actor;
      registerRealHeroAvatar(res.actorId, res.avatarImageUrl);
      if (currentActor?.avatarIcon) {
        registerRealHeroAvatar(currentActor.avatarIcon, res.avatarImageUrl);
      }
      this.api.updateHeroAvatar(res.actorId, res.avatarImageUrl);
      await this.loadShowcase(heroIdOrHandle, { includeSeasons: true });
      return res;
    } finally {
      this.settingAvatarUrl.set(null);
      this.submitting.set(false);
    }
  }

  async upsertSkill(heroIdOrHandle: string, payload: Partial<ActorSkillDto> & { name: string }): Promise<ActorSkillDto[]> {
    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<{ skills: ActorSkillDto[] }>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/skills`,
          payload,
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle);
      return res.skills;
    } finally {
      this.submitting.set(false);
    }
  }

  async deleteSkill(heroIdOrHandle: string, skillId: string): Promise<ActorSkillDto[]> {
    this.submitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.delete<{ skills: ActorSkillDto[] }>(
          `${this.base}/${encodeURIComponent(heroIdOrHandle)}/skills/${encodeURIComponent(skillId)}`,
          { headers: this.profile.authHeaders() },
        ),
      );
      await this.loadShowcase(heroIdOrHandle);
      return res.skills;
    } finally {
      this.submitting.set(false);
    }
  }

  async createPortfolioWork(
    heroIdOrHandle: string,
    payload: CreatePortfolioItemInput,
  ): Promise<HeroPortfolioItemDto> {
    this.submitting.set(true);
    try {
      const created = await this.api.createPortfolioItem(payload);
      await this.loadShowcase(heroIdOrHandle);
      return created;
    } finally {
      this.submitting.set(false);
    }
  }

  async updatePortfolioWork(
    heroIdOrHandle: string,
    itemId: string,
    payload: UpdatePortfolioItemInput,
  ): Promise<HeroPortfolioItemDto> {
    this.submitting.set(true);
    try {
      const updated = await this.api.updatePortfolioItem(itemId, payload);
      await this.loadShowcase(heroIdOrHandle);
      return updated;
    } finally {
      this.submitting.set(false);
    }
  }

  async deletePortfolioWork(heroIdOrHandle: string, itemId: string): Promise<void> {
    this.submitting.set(true);
    try {
      await this.api.deletePortfolioItem(itemId);
      await this.loadShowcase(heroIdOrHandle);
    } finally {
      this.submitting.set(false);
    }
  }
}
