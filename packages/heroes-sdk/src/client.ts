import { ACTORS_SEED, ArenaActorCardDto } from './actors.seed';
import { filterHeroCards, matchHeroesForTask } from './matching';
import { TOWERS_SEED } from './towers.seed';
import type {
  ActorTaskMatchDto,
  AttachTowerAssetInput,
  AwardTowerAchievementInput,
  CharacterShowcaseResponseDto,
  CollectibleHeroCardDto,
  HeroFeedEventCategory,
  HeroFeedEventKind,
  HeroPathwayEventDto,
  HeroPostDto,
  ListHeroesQuery,
  MatchHeroesForTaskInput,
  StudioPromptEntryDto,
  StudioPromptsPageDto,
  TowerAchievementDto,
  TowerAssetDto,
  TowerDetailDto,
  TowerDto,
} from './types';

export interface HeroesApiClientOptions {
  /** Base API URL of Lemon Heroes, e.g. http://127.0.0.1:3050/api */
  baseUrl?: string;
  /** Optional profile ID sent via x-profile-id */
  profileId?: string;
  /** Optional bearer token for authenticated endpoints */
  token?: string;
  /** Request timeout in ms (default: 4000) */
  timeoutMs?: number;
  /** Fall back to canonical ACTORS_SEED when remote Lemon Heroes API is offline (default: true) */
  fallbackToSeeds?: boolean;
}

export class HeroesApiClient {
  public readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fallbackToSeeds: boolean;
  private readonly defaultHeaders: Record<string, string>;
  private cache = new Map<string, ArenaActorCardDto>(
    ACTORS_SEED.map((actor) => [actor.id, actor]),
  );

  constructor(opts: HeroesApiClientOptions = {}) {
    this.baseUrl = (opts.baseUrl || 'http://127.0.0.1:3050/api').replace(/\/+$/, '');
    this.timeoutMs = opts.timeoutMs ?? 4000;
    this.fallbackToSeeds = opts.fallbackToSeeds ?? true;
    this.defaultHeaders = {
      ...(opts.profileId ? { 'x-profile-id': opts.profileId } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    };
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...this.defaultHeaders,
          ...(init?.headers as Record<string, string> | undefined),
        },
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Lemon Heroes API ${res.status}: ${errText || res.statusText}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  async listHeroes(query: ListHeroesQuery = {}): Promise<ArenaActorCardDto[]> {
    const params = new URLSearchParams();
    if (query.category) params.set('category', query.category);
    if (query.search) params.set('search', query.search);
    if (query.tower) params.set('tower', query.tower);
    if (query.guildRank) params.set('guildRank', query.guildRank);
    if (query.isLead !== undefined) params.set('isLead', String(query.isLead));
    if (query.skill) params.set('skill', query.skill);
    const qs = params.toString();

    try {
      const list = await this.requestJson<ArenaActorCardDto[]>(`/heroes${qs ? `?${qs}` : ''}`);
      for (const item of list) {
        this.cache.set(item.id, item);
      }
      return list;
    } catch (err) {
      if (!this.fallbackToSeeds) throw err;
      return filterHeroCards(Array.from(this.cache.values()), query);
    }
  }

  async getHero(idOrHandle: string): Promise<ArenaActorCardDto | null> {
    const clean = (idOrHandle || '').trim();
    if (!clean) return null;

    try {
      const hero = await this.requestJson<ArenaActorCardDto>(`/heroes/${encodeURIComponent(clean)}`);
      if (hero?.id) {
        this.cache.set(hero.id, hero);
      }
      return hero;
    } catch (err) {
      if (!this.fallbackToSeeds) throw err;
      const lower = clean.toLowerCase();
      for (const cached of this.cache.values()) {
        if (cached.id === clean || cached.handle.toLowerCase() === lower) {
          return cached;
        }
      }
      return null;
    }
  }

  async matchForTask(input: MatchHeroesForTaskInput): Promise<ActorTaskMatchDto[]> {
    try {
      return await this.requestJson<ActorTaskMatchDto[]>('/heroes/match', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    } catch (err) {
      if (!this.fallbackToSeeds) throw err;
      return matchHeroesForTask(Array.from(this.cache.values()), input);
    }
  }

  async getShowcase(
    idOrHandle: string,
    opts?: { slot?: string; intent?: string; vectorTag?: string; includeSeasons?: boolean },
  ): Promise<CharacterShowcaseResponseDto> {
    const params = new URLSearchParams();
    if (opts?.slot) params.set('slot', opts.slot);
    if (opts?.intent) params.set('intent', opts.intent);
    if (opts?.vectorTag) params.set('vectorTag', opts.vectorTag);
    if (opts?.includeSeasons) params.set('includeSeasons', 'true');
    const qs = params.toString();
    return this.requestJson<CharacterShowcaseResponseDto>(
      `/heroes/${encodeURIComponent(idOrHandle)}/showcase${qs ? `?${qs}` : ''}`,
    );
  }

  async listCards(opts?: { heroId?: string; cardType?: string; tower?: string }): Promise<CollectibleHeroCardDto[]> {
    const params = new URLSearchParams();
    if (opts?.heroId) params.set('heroId', opts.heroId);
    if (opts?.cardType) params.set('cardType', opts.cardType);
    if (opts?.tower) params.set('tower', opts.tower);
    const qs = params.toString();
    return this.requestJson<CollectibleHeroCardDto[]>(`/cards${qs ? `?${qs}` : ''}`);
  }

  async listFeed(opts?: {
    tower?: string;
    heroId?: string;
    intent?: string;
    eventKind?: HeroFeedEventKind;
    category?: HeroFeedEventCategory;
    search?: string;
    limit?: number;
  }): Promise<HeroPostDto[]> {
    const params = new URLSearchParams();
    if (opts?.tower) params.set('tower', opts.tower);
    if (opts?.heroId) params.set('heroId', opts.heroId);
    if (opts?.intent) params.set('intent', opts.intent);
    if (opts?.eventKind) params.set('eventKind', opts.eventKind);
    if (opts?.category) params.set('category', opts.category);
    if (opts?.search) params.set('search', opts.search);
    if (opts?.limit) params.set('limit', String(opts.limit));
    const qs = params.toString();
    return this.requestJson<HeroPostDto[]>(`/social/feed${qs ? `?${qs}` : ''}`);
  }

  async getHeroPathway(idOrHandle: string): Promise<HeroPathwayEventDto[]> {
    return this.requestJson<HeroPathwayEventDto[]>(
      `/heroes/${encodeURIComponent(idOrHandle)}/pathway`,
    );
  }

  async listStudioPrompts(opts?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptEntryDto[]> {
    const params = new URLSearchParams();
    if (opts?.heroId) params.set('heroId', opts.heroId);
    if (opts?.search) params.set('search', opts.search);
    if (opts?.limit !== undefined) params.set('limit', String(opts.limit));
    if (opts?.offset !== undefined) params.set('offset', String(opts.offset));
    const qs = params.toString();
    return this.requestJson<StudioPromptEntryDto[]>(`/studio/prompts${qs ? `?${qs}` : ''}`);
  }

  async listStudioPromptsPage(opts?: {
    heroId?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<StudioPromptsPageDto> {
    const params = new URLSearchParams();
    if (opts?.heroId) params.set('heroId', opts.heroId);
    if (opts?.search) params.set('search', opts.search);
    if (opts?.limit !== undefined) params.set('limit', String(opts.limit));
    if (opts?.offset !== undefined) params.set('offset', String(opts.offset));
    const qs = params.toString();
    return this.requestJson<StudioPromptsPageDto>(`/studio/prompts/page${qs ? `?${qs}` : ''}`);
  }

  /* ------------------------------- Towers -------------------------------- */

  async listTowers(): Promise<TowerDto[]> {
    try {
      return await this.requestJson<TowerDto[]>('/towers');
    } catch (err) {
      if (!this.fallbackToSeeds) throw err;
      return TOWERS_SEED.map((tower) => ({ ...tower }));
    }
  }

  async getTower(slugOrElement: string): Promise<TowerDetailDto> {
    return this.requestJson<TowerDetailDto>(`/towers/${encodeURIComponent(slugOrElement)}`);
  }

  async listAchievements(query?: { heroId?: string; tower?: string }): Promise<TowerAchievementDto[]> {
    const params = new URLSearchParams();
    if (query?.heroId) params.set('heroId', query.heroId);
    if (query?.tower) params.set('tower', query.tower);
    const qs = params.toString();
    return this.requestJson<TowerAchievementDto[]>(`/achievements${qs ? `?${qs}` : ''}`);
  }

  async awardAchievement(input: AwardTowerAchievementInput): Promise<TowerAchievementDto> {
    return this.requestJson<TowerAchievementDto>('/achievements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async listTowerAssets(tower: string): Promise<TowerAssetDto[]> {
    return this.requestJson<TowerAssetDto[]>(`/towers/${encodeURIComponent(tower)}/assets`);
  }

  async attachTowerAsset(tower: string, input: AttachTowerAssetInput): Promise<TowerAssetDto> {
    return this.requestJson<TowerAssetDto>(`/towers/${encodeURIComponent(tower)}/assets`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }
}
