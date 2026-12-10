import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ACTORS_SEED,
  ArenaActorCardDto,
  ArenaTower,
  CollectibleHeroCardDto,
  HeroCardProfileDto,
  HeroFeedEventCategory,
  HeroFeedEventKind,
  HeroMediaAttachmentDto,
  HeroPathwayEventDto,
  HeroPostDto,
  HeroRelationDto,
  HeroRelationType,
  registerRealHeroAvatars,
  ShowcaseAssetIntent,
  StudioPromptEntryDto,
  TowerAchievementDto,
  TowerAssetDto,
  TowerDetailDto,
  TowerDto,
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
  readonly towers = signal<TowerDto[]>([]);
  readonly loadingTowers = signal<boolean>(false);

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

  updateHeroAvatar(heroId: string, avatarImageUrl: string | null): void {
    const cleanId = heroId.trim();
    if (!cleanId) return;
    let matchedIcon: string | undefined;
    this.heroes.update((list) =>
      list.map((hero) => {
        if (hero.id !== cleanId && hero.handle !== cleanId) return hero;
        matchedIcon = hero.avatarIcon;
        return { ...hero, avatarImageUrl };
      }),
    );
    registerRealHeroAvatars([
      { id: cleanId, avatarIcon: matchedIcon, avatarImageUrl },
    ]);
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

  getHero(idOrHandle: string): Promise<HeroCardProfileDto> {
    return firstValueFrom(
      this.http.get<HeroCardProfileDto>(`${this.base}/heroes/${encodeURIComponent(idOrHandle)}`),
    );
  }

  async updateHero(
    idOrHandle: string,
    payload: Partial<Omit<HeroCardProfileDto, 'tower' | 'engineeringRole' | 'everydayRole'>> & {
      tower?: ArenaTower | null;
      engineeringRole?: string | null;
      everydayRole?: string | null;
    },
  ): Promise<HeroCardProfileDto> {
    const updated = await firstValueFrom(
      this.http.patch<HeroCardProfileDto>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}`,
        payload,
        { headers: this.profile.authHeaders() },
      ),
    );
    this.heroes.update((list) =>
      list.map((h) => (h.id === updated.id ? { ...h, ...updated } : h)),
    );
    return updated;
  }

  async uploadMediaFile(
    file: File,
    opts?: { filename?: string; folderPath?: string; caption?: string; prompt?: string; visibility?: 'PUBLIC' | 'PRIVATE'; tags?: string[] },
  ): Promise<{ uploadedToHub: boolean; attachment: HeroMediaAttachmentDto }> {
    const form = new FormData();
    form.append('file', file, opts?.filename || file.name);
    if (opts?.folderPath) form.append('folderPath', opts.folderPath);
    if (opts?.caption) form.append('caption', opts.caption);
    if (opts?.prompt) form.append('prompt', opts.prompt);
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

  async listFeed(query?: {
    tower?: string;
    heroId?: string;
    intent?: string;
    eventKind?: HeroFeedEventKind;
    category?: HeroFeedEventCategory;
    search?: string;
    limit?: number;
  }): Promise<HeroPostDto[]> {
    let params = new HttpParams();
    if (query?.tower) params = params.set('tower', query.tower);
    if (query?.heroId) params = params.set('heroId', query.heroId);
    if (query?.intent) params = params.set('intent', query.intent);
    if (query?.eventKind) params = params.set('eventKind', query.eventKind);
    if (query?.category && query.category !== 'all') params = params.set('category', query.category);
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
    mediaAttachments?: HeroMediaAttachmentDto[];
    cardId?: string;
    isPinned?: boolean;
  }): Promise<{ post: HeroPostDto }> {
    return firstValueFrom(
      this.http.post<{ post: HeroPostDto }>(`${this.base}/social/posts`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  getHeroPathway(idOrHandle: string): Promise<HeroPathwayEventDto[]> {
    return firstValueFrom(
      this.http.get<HeroPathwayEventDto[]>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/pathway`,
      ),
    );
  }

  listStudioPrompts(query?: {
    heroId?: string;
    featuredOnly?: boolean;
    search?: string;
  }): Promise<StudioPromptEntryDto[]> {
    let params = new HttpParams();
    if (query?.heroId && query.heroId !== 'all') params = params.set('heroId', query.heroId);
    if (query?.featuredOnly) params = params.set('featuredOnly', 'true');
    if (query?.search?.trim()) params = params.set('search', query.search.trim());
    return firstValueFrom(
      this.http.get<StudioPromptEntryDto[]>(`${this.base}/studio/prompts`, { params }),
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

  async loadTowers(): Promise<TowerDto[]> {
    this.loadingTowers.set(true);
    try {
      const list = await firstValueFrom(this.http.get<TowerDto[]>(`${this.base}/towers`));
      this.towers.set(list);
      return list;
    } finally {
      this.loadingTowers.set(false);
    }
  }

  getTower(slugOrElement: string): Promise<TowerDetailDto> {
    return firstValueFrom(
      this.http.get<TowerDetailDto>(`${this.base}/towers/${encodeURIComponent(slugOrElement)}`),
    );
  }

  listAchievements(query?: { heroId?: string; tower?: string }): Promise<TowerAchievementDto[]> {
    let params = new HttpParams();
    if (query?.heroId) params = params.set('heroId', query.heroId);
    if (query?.tower) params = params.set('tower', query.tower);
    return firstValueFrom(
      this.http.get<TowerAchievementDto[]>(`${this.base}/achievements`, { params }),
    );
  }

  awardAchievement(payload: {
    title: string;
    description: string;
    towerElement?: string;
    badgeIcon?: string;
    imageUrl?: string;
    rarity?: string;
    recipientHeroIds: string[];
    awardedByName?: string;
    noteRef?: string;
  }): Promise<TowerAchievementDto> {
    return firstValueFrom(
      this.http.post<TowerAchievementDto>(`${this.base}/achievements`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  listTowerAssets(tower: string): Promise<TowerAssetDto[]> {
    return firstValueFrom(
      this.http.get<TowerAssetDto[]>(`${this.base}/towers/${encodeURIComponent(tower)}/assets`),
    );
  }

  attachTowerAsset(
    tower: string,
    payload: {
      title: string;
      url: string;
      description?: string;
      kind?: string;
      thumbnailUrl?: string;
      mediaAssetId?: string;
      tags?: string[];
      isFeatured?: boolean;
    },
  ): Promise<TowerAssetDto> {
    return firstValueFrom(
      this.http.post<TowerAssetDto>(
        `${this.base}/towers/${encodeURIComponent(tower)}/assets`,
        payload,
        { headers: this.profile.authHeaders() },
      ),
    );
  }
}
