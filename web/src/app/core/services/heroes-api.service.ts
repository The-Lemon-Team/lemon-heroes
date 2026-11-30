import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ACTORS_SEED,
  ArenaActorCardDto,
  CollectibleHeroCardDto,
  HeroCardProfileDto,
  HeroMediaAttachmentDto,
  HeroPostDto,
  HeroRelationDto,
  HeroRelationType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';
import { registerRealHeroAvatar } from '../../shared/components/actor-avatar.component';
import { ProfileService } from './profile.service';

@Injectable({ providedIn: 'root' })
export class HeroesApiService {
  private readonly http = inject(HttpClient);
  private readonly profile = inject(ProfileService);
  private readonly base = environment.apiUrl;

  readonly heroes = signal<HeroCardProfileDto[]>(ACTORS_SEED);
  readonly loadingHeroes = signal<boolean>(false);

  async loadHeroes(query?: { tower?: string; category?: string; search?: string }): Promise<HeroCardProfileDto[]> {
    this.loadingHeroes.set(true);
    try {
      let params = new HttpParams();
      if (query?.tower) params = params.set('tower', query.tower);
      if (query?.category) params = params.set('category', query.category);
      if (query?.search) params = params.set('search', query.search);

      const list = await firstValueFrom(
        this.http.get<HeroCardProfileDto[]>(`${this.base}/heroes`, { params }),
      );
      for (const h of list) {
        if (h.avatarImageUrl) {
          registerRealHeroAvatar(h.id, h.avatarImageUrl);
          registerRealHeroAvatar(h.avatarIcon, h.avatarImageUrl);
        }
      }
      this.heroes.set(list);
      return list;
    } finally {
      this.loadingHeroes.set(false);
    }
  }

  async createHero(payload: Partial<ArenaActorCardDto> & { name: string; era?: string; visibility?: 'PUBLIC' | 'PRIVATE' }): Promise<HeroCardProfileDto> {
    const created = await firstValueFrom(
      this.http.post<HeroCardProfileDto>(`${this.base}/heroes`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
    await this.loadHeroes();
    return created;
  }

  async uploadMediaFile(
    file: File,
    opts?: { filename?: string; folderPath?: string; caption?: string; visibility?: 'PUBLIC' | 'PRIVATE'; tags?: string[] },
  ): Promise<{ uploadedToHub: boolean; attachment: HeroMediaAttachmentDto }> {
    const form = new FormData();
    form.append('file', file, opts?.filename || file.name);
    if (opts?.folderPath) form.append('folderPath', opts.folderPath);
    if (opts?.caption) form.append('caption', opts.caption);
    if (opts?.visibility) form.append('visibility', opts.visibility);
    if (opts?.tags?.length) form.append('tags', opts.tags.join(','));

    return firstValueFrom(
      this.http.post<{ uploadedToHub: boolean; attachment: HeroMediaAttachmentDto }>(
        `${this.base}/media/upload`,
        form,
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  async listCards(query?: { heroId?: string; cardType?: string; tower?: string; search?: string }): Promise<CollectibleHeroCardDto[]> {
    let params = new HttpParams();
    if (query?.heroId) params = params.set('heroId', query.heroId);
    if (query?.cardType) params = params.set('cardType', query.cardType);
    if (query?.tower) params = params.set('tower', query.tower);
    if (query?.search) params = params.set('search', query.search);
    return firstValueFrom(this.http.get<CollectibleHeroCardDto[]>(`${this.base}/cards`, { params }));
  }

  async createCard(payload: {
    heroId: string;
    title: string;
    subtitle?: string;
    description?: string;
    cardType?: string;
    rarity?: string;
    era?: string;
    intent?: ShowcaseAssetIntent;
    tower?: string;
    artworkUrl?: string;
    dataBase64?: string;
    filename?: string;
    mimeType?: string;
    prompt?: string;
    style?: string;
    tags?: string[];
    isFeatured?: boolean;
  }): Promise<CollectibleHeroCardDto> {
    return firstValueFrom(
      this.http.post<CollectibleHeroCardDto>(`${this.base}/cards`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  async deleteCard(cardId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${this.base}/cards/${encodeURIComponent(cardId)}`, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  async listFeed(query?: { tower?: string; heroId?: string; intent?: string; search?: string; limit?: number }): Promise<HeroPostDto[]> {
    let params = new HttpParams();
    if (query?.tower) params = params.set('tower', query.tower);
    if (query?.heroId) params = params.set('heroId', query.heroId);
    if (query?.intent) params = params.set('intent', query.intent);
    if (query?.search) params = params.set('search', query.search);
    if (query?.limit) params = params.set('limit', String(query.limit));
    return firstValueFrom(this.http.get<HeroPostDto[]>(`${this.base}/social/feed`, { params }));
  }

  async createPost(payload: {
    heroId: string;
    coHeroId?: string;
    parentPostId?: string;
    postType?: 'thought' | 'action' | 'proposal' | 'dialogue';
    intent?: ShowcaseAssetIntent;
    title?: string;
    text: string;
    moodEmoji?: string;
    vectorTag?: string;
    tags?: string[];
    mediaAssetIds?: string[];
    cardId?: string;
    isPinned?: boolean;
  }): Promise<{ post: HeroPostDto }> {
    return firstValueFrom(
      this.http.post<{ post: HeroPostDto }>(`${this.base}/social/posts`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  async reactToPost(postId: string, reactorHeroId: string, emoji = '❤️'): Promise<{ reacted: boolean; post: HeroPostDto }> {
    return firstValueFrom(
      this.http.post<{ reacted: boolean; post: HeroPostDto }>(
        `${this.base}/social/posts/${encodeURIComponent(postId)}/react`,
        { reactorHeroId, emoji },
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  async addRelation(
    sourceHeroId: string,
    targetHeroId: string,
    relationType: HeroRelationType = 'FOLLOW',
    note?: string,
  ): Promise<HeroRelationDto> {
    return firstValueFrom(
      this.http.post<HeroRelationDto>(
        `${this.base}/heroes/${encodeURIComponent(sourceHeroId)}/relations`,
        { targetHeroId, relationType, note },
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  async removeRelation(sourceHeroId: string, targetHeroId: string, relationType?: HeroRelationType): Promise<void> {
    let params = new HttpParams();
    if (relationType) params = params.set('relationType', relationType);
    await firstValueFrom(
      this.http.delete(
        `${this.base}/heroes/${encodeURIComponent(sourceHeroId)}/relations/${encodeURIComponent(targetHeroId)}`,
        { params, headers: this.profile.authHeaders() },
      ),
    );
  }
}
