import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  HeroAchievementsResponseDto,
  HeroProgressionDto,
  HeroZonePresenceDto,
  HeroicPathResponseDto,
  SpacePresenceMapResponseDto,
} from '@lemon/space-sdk';
import {
  ACTORS_SEED,
  ArenaActorCardDto,
  ArenaTower,
  CharacterShowcaseAssetDto,
  CharacterShowcaseResponseDto,
  CollectibleHeroCardDto,
  CreatePortfolioItemInput,
  HeroCardProfileDto,
  HeroFeedEventCategory,
  HeroFeedEventKind,
  HeroMediaAttachmentDto,
  HeroPathwayEventDto,
  HeroPortfolioItemDto,
  HeroPostDto,
  HeroRelationDto,
  HeroRelationType,
  HeroSpecialization,
  HeroWorkMode,
  ListPortfolioQuery,
  registerRealHeroAvatars,
  ShowcaseAssetIntent,
  StudioPromptEntryDto,
  StudioPromptsPageDto,
  TowerAchievementDto,
  TowerAssetDto,
  TowerDetailDto,
  TowerDto,
  UpdatePortfolioItemInput,
} from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';
import { registerRealHeroAvatar } from '../../shared/components/actor-avatar.component';
import { ProfileService } from './profile.service';

const AVATAR_CACHE_STORAGE_KEY = 'lemon_heroes_avatar_cache_v1';
const INCLUDE_TEST_STORAGE_KEY = 'lemon_heroes_include_test_sessions_v1';

function readIncludeTestFlag(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(INCLUDE_TEST_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function readCachedAvatarMap(): Record<string, string> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(AVATAR_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof key === 'string' && typeof val === 'string' && val.trim()) {
        result[key] = val.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeCachedAvatarMap(heroes: ReadonlyArray<HeroCardProfileDto>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const map: Record<string, string> = {};
    for (const hero of heroes) {
      const url = hero.avatarImageUrl?.trim();
      if (hero.id && url) {
        map[hero.id] = url;
      }
    }
    localStorage.setItem(AVATAR_CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function hydrateSeedHeroesFromCache(cachedMap: Record<string, string>): HeroCardProfileDto[] {
  const seed = ACTORS_SEED.map((hero) => {
    const cachedUrl = cachedMap[hero.id];
    return cachedUrl ? { ...hero, avatarImageUrl: cachedUrl } : hero;
  });
  registerRealHeroAvatars(seed);
  for (const [id, url] of Object.entries(cachedMap)) {
    registerRealHeroAvatar(id, url);
  }
  return seed;
}

@Injectable({ providedIn: 'root' })
export class HeroesApiService {
  private readonly http = inject(HttpClient);
  private readonly profile = inject(ProfileService);
  private readonly base = environment.apiUrl;
  private defaultLoadInFlight: Promise<HeroCardProfileDto[]> | null = null;

  readonly heroes = signal<HeroCardProfileDto[]>(hydrateSeedHeroesFromCache(readCachedAvatarMap()));
  readonly loadingHeroes = signal<boolean>(false);
  readonly heroesLoaded = signal<boolean>(false);
  readonly towers = signal<TowerDto[]>([]);
  readonly loadingTowers = signal<boolean>(false);

  ensureHeroesLoaded(): Promise<HeroCardProfileDto[]> {
    if (this.heroesLoaded()) {
      return Promise.resolve(this.heroes());
    }
    if (this.defaultLoadInFlight) {
      return this.defaultLoadInFlight;
    }
    this.defaultLoadInFlight = this.loadHeroes().finally(() => {
      this.defaultLoadInFlight = null;
    });
    return this.defaultLoadInFlight;
  }

  async loadHeroes(query?: {
    tower?: string;
    category?: string;
    specialization?: HeroSpecialization | string;
    workMode?: HeroWorkMode | string;
    search?: string;
    includeArchived?: boolean;
    status?: 'ACTIVE' | 'ARCHIVED' | 'ALL';
  }): Promise<HeroCardProfileDto[]> {
    const isUnfiltered =
      !query?.tower &&
      !query?.category &&
      !query?.specialization &&
      !query?.workMode &&
      !query?.search &&
      !query?.includeArchived &&
      !query?.status;
    if (isUnfiltered && this.defaultLoadInFlight) {
      return this.defaultLoadInFlight;
    }

    this.loadingHeroes.set(true);
    try {
      let params = new HttpParams();
      if (query?.tower) params = params.set('tower', query.tower);
      if (query?.category) params = params.set('category', query.category);
      if (query?.specialization) params = params.set('specialization', query.specialization);
      if (query?.workMode) params = params.set('workMode', query.workMode);
      if (query?.search) params = params.set('search', query.search);
      if (query?.includeArchived) params = params.set('includeArchived', 'true');
      if (query?.status) params = params.set('status', query.status);

      const list = await firstValueFrom(
        this.http.get<HeroCardProfileDto[]>(`${this.base}/heroes`, { params }),
      );
      for (const h of list) {
        registerRealHeroAvatar(h.id, h.avatarImageUrl ?? null);
        if (h.handle) registerRealHeroAvatar(h.handle, h.avatarImageUrl ?? null);
      }
      registerRealHeroAvatars(list);
      if (isUnfiltered) {
        this.heroes.set(list);
        this.heroesLoaded.set(true);
        writeCachedAvatarMap(list);
      }
      return list;
    } finally {
      this.loadingHeroes.set(false);
    }
  }

  async getOffboardingSummary(idOrHandle: string): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.base}/heroes/${encodeURIComponent(idOrHandle)}/offboarding-summary`),
    );
  }

  async archiveHero(idOrHandle: string, reason?: string): Promise<any> {
    const res = await firstValueFrom(
      this.http.post<any>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/archive`,
        { reason },
        { headers: this.profile.authHeaders() },
      ),
    );
    await this.loadHeroes();
    return res;
  }

  async restoreHero(idOrHandle: string): Promise<HeroCardProfileDto> {
    const restored = await firstValueFrom(
      this.http.post<HeroCardProfileDto>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/restore`,
        {},
        { headers: this.profile.authHeaders() },
      ),
    );
    await this.loadHeroes();
    return restored;
  }

  async purgeHero(idOrHandle: string, reason?: string): Promise<any> {
    const res = await firstValueFrom(
      this.http.post<any>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/purge`,
        { reason },
        { headers: this.profile.authHeaders() },
      ),
    );
    await this.loadHeroes();
    return res;
  }

  updateHeroAvatar(heroId: string, avatarImageUrl: string | null): void {
    const cleanId = heroId.trim();
    if (!cleanId) return;
    let matchedIcon: string | undefined;
    let matchedId: string | undefined;
    this.heroes.update((list) =>
      list.map((hero) => {
        if (hero.id !== cleanId && hero.handle !== cleanId) return hero;
        matchedId = hero.id;
        matchedIcon = hero.avatarIcon;
        return { ...hero, avatarImageUrl };
      }),
    );
    registerRealHeroAvatar(matchedId || cleanId, avatarImageUrl);
    if (matchedIcon && (matchedId || cleanId) === `actor-${matchedIcon}`) {
      registerRealHeroAvatar(matchedIcon, avatarImageUrl);
    }
    registerRealHeroAvatars([
      { id: matchedId || cleanId, avatarIcon: matchedIcon, avatarImageUrl },
    ]);
    writeCachedAvatarMap(this.heroes());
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

  async listHeroShowcaseAssets(heroId: string): Promise<CharacterShowcaseAssetDto[]> {
    const clean = heroId.trim();
    if (!clean) return [];
    const res = await firstValueFrom(
      this.http.get<CharacterShowcaseResponseDto>(
        `${this.base}/heroes/${encodeURIComponent(clean)}/showcase`,
        { params: new HttpParams().set('includeSeasons', 'false') },
      ),
    );
    return Array.isArray(res?.assets) ? res.assets : [];
  }

  async updateHero(
    idOrHandle: string,
    payload: Partial<
      Omit<
        HeroCardProfileDto,
        'tower' | 'engineeringRole' | 'everydayRole' | 'specialization' | 'secondarySpecializations' | 'workMode'
      >
    > & {
      tower?: ArenaTower | null;
      engineeringRole?: string | null;
      everydayRole?: string | null;
      specialization?: HeroSpecialization | null;
      secondarySpecializations?: HeroSpecialization[];
      workMode?: HeroWorkMode | null;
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

  async listPortfolio(query?: ListPortfolioQuery): Promise<HeroPortfolioItemDto[]> {
    let params = new HttpParams();
    if (query?.heroId) params = params.set('heroId', query.heroId);
    if (query?.skillId) params = params.set('skillId', query.skillId);
    if (query?.workType && query.workType !== 'ALL') params = params.set('workType', query.workType);
    if (query?.tower && query.tower !== 'ALL') params = params.set('tower', query.tower);
    if (query?.era) params = params.set('era', query.era);
    if (query?.featured) params = params.set('featured', 'true');
    if (query?.synergyOnly) params = params.set('synergyOnly', 'true');
    if (query?.search) params = params.set('search', query.search);
    return firstValueFrom(
      this.http.get<HeroPortfolioItemDto[]>(`${this.base}/portfolio`, { params }),
    );
  }

  async createPortfolioItem(payload: CreatePortfolioItemInput): Promise<HeroPortfolioItemDto> {
    return firstValueFrom(
      this.http.post<HeroPortfolioItemDto>(`${this.base}/portfolio`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  async updatePortfolioItem(
    itemId: string,
    payload: UpdatePortfolioItemInput,
  ): Promise<HeroPortfolioItemDto> {
    return firstValueFrom(
      this.http.patch<HeroPortfolioItemDto>(
        `${this.base}/portfolio/${encodeURIComponent(itemId)}`,
        payload,
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  async deletePortfolioItem(itemId: string): Promise<{ ok: boolean; id: string }> {
    return firstValueFrom(
      this.http.delete<{ ok: boolean; id: string }>(
        `${this.base}/portfolio/${encodeURIComponent(itemId)}`,
        { headers: this.profile.authHeaders() },
      ),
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
    portfolioItemId?: string;
    isPinned?: boolean;
  }): Promise<{ post: HeroPostDto }> {
    return firstValueFrom(
      this.http.post<{ post: HeroPostDto }>(`${this.base}/social/posts`, payload, {
        headers: this.profile.authHeaders(),
      }),
    );
  }

  async updatePost(postId: string, payload: { isPinned?: boolean }): Promise<HeroPostDto> {
    return firstValueFrom(
      this.http.patch<HeroPostDto>(
        `${this.base}/social/posts/${encodeURIComponent(postId)}`,
        payload,
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  async deletePost(postId: string): Promise<{ deleted: boolean; id: string }> {
    return firstValueFrom(
      this.http.delete<{ deleted: boolean; id: string }>(
        `${this.base}/social/posts/${encodeURIComponent(postId)}`,
        { headers: this.profile.authHeaders() },
      ),
    );
  }

  getHeroPathway(idOrHandle: string): Promise<HeroPathwayEventDto[]> {
    return firstValueFrom(
      this.http.get<HeroPathwayEventDto[]>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/pathway`,
      ),
    );
  }

  readonly includeTestSessions = signal<boolean>(readIncludeTestFlag());

  toggleIncludeTestSessions(): boolean {
    const next = !this.includeTestSessions();
    this.includeTestSessions.set(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(INCLUDE_TEST_STORAGE_KEY, String(next));
      }
    } catch {
      // ignore storage quota errors
    }
    return next;
  }

  getHeroSpacePath(
    idOrHandle: string,
    opts?: { includeTest?: boolean },
  ): Promise<HeroicPathResponseDto & { spaceConnected?: boolean }> {
    const includeTest = opts?.includeTest ?? this.includeTestSessions();
    let params = new HttpParams();
    if (includeTest) params = params.set('includeTest', 'true');
    return firstValueFrom(
      this.http.get<HeroicPathResponseDto & { spaceConnected?: boolean }>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/space/path`,
        { params },
      ),
    );
  }

  getHeroSpaceProgression(
    idOrHandle: string,
    opts?: { includeTest?: boolean },
  ): Promise<HeroProgressionDto & { spaceConnected?: boolean }> {
    const includeTest = opts?.includeTest ?? this.includeTestSessions();
    let params = new HttpParams();
    if (includeTest) params = params.set('includeTest', 'true');
    return firstValueFrom(
      this.http.get<HeroProgressionDto & { spaceConnected?: boolean }>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/space/progression`,
        { params },
      ),
    );
  }

  getHeroSpaceAchievements(
    idOrHandle: string,
    opts?: { includeTest?: boolean },
  ): Promise<HeroAchievementsResponseDto & { spaceConnected?: boolean }> {
    const includeTest = opts?.includeTest ?? this.includeTestSessions();
    let params = new HttpParams();
    if (includeTest) params = params.set('includeTest', 'true');
    return firstValueFrom(
      this.http.get<HeroAchievementsResponseDto & { spaceConnected?: boolean }>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/space/achievements`,
        { params },
      ),
    );
  }

  getHeroSpaceZones(
    idOrHandle: string,
    opts?: { includeTest?: boolean },
  ): Promise<{ actorId: string; zones: HeroZonePresenceDto[]; spaceConnected?: boolean }> {
    const includeTest = opts?.includeTest ?? this.includeTestSessions();
    let params = new HttpParams();
    if (includeTest) params = params.set('includeTest', 'true');
    return firstValueFrom(
      this.http.get<{ actorId: string; zones: HeroZonePresenceDto[]; spaceConnected?: boolean }>(
        `${this.base}/heroes/${encodeURIComponent(idOrHandle)}/space/zones`,
        { params },
      ),
    );
  }

  getSpacePresenceMap(query?: {
    zoneId?: string;
    towerElement?: string;
    epochId?: string;
    includeTest?: boolean;
  }): Promise<SpacePresenceMapResponseDto & { spaceConnected?: boolean }> {
    let params = new HttpParams();
    if (query?.zoneId) params = params.set('zoneId', query.zoneId);
    if (query?.towerElement) params = params.set('towerElement', query.towerElement);
    if (query?.epochId) params = params.set('epochId', query.epochId);
    if (query?.includeTest ?? this.includeTestSessions()) {
      params = params.set('includeTest', 'true');
    }
    return firstValueFrom(
      this.http.get<SpacePresenceMapResponseDto & { spaceConnected?: boolean }>(
        `${this.base}/space/presence`,
        { params },
      ),
    );
  }

  getHeroEconomyBalance(
    actorId: string,
    opts?: { includeTest?: boolean },
  ): Promise<{
    actorId: string;
    accountId: string | null;
    available: boolean;
    includeTest: boolean;
    balances: Record<string, number>;
    verifiedBalances: Record<string, number>;
    testDelta: Record<string, number>;
    effectiveBalances: Record<string, number>;
    updatedAt: string | null;
  }> {
    const includeTest = opts?.includeTest ?? this.includeTestSessions();
    let params = new HttpParams();
    if (includeTest) params = params.set('includeTest', 'true');
    return firstValueFrom(
      this.http.get<{
        actorId: string;
        accountId: string | null;
        available: boolean;
        includeTest: boolean;
        balances: Record<string, number>;
        verifiedBalances: Record<string, number>;
        testDelta: Record<string, number>;
        effectiveBalances: Record<string, number>;
        updatedAt: string | null;
      }>(`${this.base}/economy/heroes/${encodeURIComponent(actorId)}`, { params }),
    );
  }

  listStudioPrompts(query?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptEntryDto[]> {
    let params = new HttpParams();
    if (query?.heroId && query.heroId !== 'all') params = params.set('heroId', query.heroId);
    if (query?.search?.trim()) params = params.set('search', query.search.trim());
    if (query?.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query?.offset !== undefined) params = params.set('offset', String(query.offset));
    return firstValueFrom(
      this.http.get<StudioPromptEntryDto[]>(`${this.base}/studio/prompts`, { params }),
    );
  }

  listStudioPromptsPage(query?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptsPageDto> {
    let params = new HttpParams();
    if (query?.heroId && query.heroId !== 'all') params = params.set('heroId', query.heroId);
    if (query?.search?.trim()) params = params.set('search', query.search.trim());
    if (query?.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query?.offset !== undefined) params = params.set('offset', String(query.offset));
    return firstValueFrom(
      this.http.get<StudioPromptsPageDto>(`${this.base}/studio/prompts/page`, { params }),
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
