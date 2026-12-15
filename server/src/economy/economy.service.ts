import { Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import {
  resolveTowerProfile,
  TOWERS_SEED,
  type TowerEconomyBalanceDto,
  type TowerEconomyBalancesResponseDto,
  type TowerEconomyOwnerType,
  type TowerElement,
} from '@lemon/heroes-sdk';

export const ECONOMY_SERVICE_OPTIONS = 'ECONOMY_SERVICE_OPTIONS';

export interface EconomyAccountPayload {
  id: string;
  ownerType?: string;
  ownerId?: string;
  displayName?: string | null;
  towerElement?: string | null;
  balances?: Record<string, unknown> | null;
  verifiedBalances?: Record<string, unknown> | null;
  testDelta?: Record<string, unknown> | null;
  effectiveBalances?: Record<string, unknown> | null;
}

export interface HeroEconomyBalanceDto {
  actorId: string;
  accountId: string | null;
  available: boolean;
  includeTest: boolean;
  balances: Record<string, number>;
  verifiedBalances: Record<string, number>;
  testDelta: Record<string, number>;
  effectiveBalances: Record<string, number>;
  updatedAt: string | null;
}

export interface EconomyServiceOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface TowerBalanceCache {
  itemsByElement: Map<TowerElement, TowerEconomyBalanceDto>;
  updatedAt: string;
  fetchedAtMs: number;
}

const DEFAULT_ECONOMY_URL = 'http://192.168.1.100:3020';
const DEFAULT_CACHE_TTL_MS = 15_000;
const DEFAULT_TIMEOUT_MS = 2_500;

function normalizeBalances(raw: Record<string, unknown> | null | undefined): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [code, value] of Object.entries(raw)) {
    const cleanCode = code.trim().toUpperCase();
    const numeric = typeof value === 'number' ? value : Number(value);
    if (cleanCode && Number.isFinite(numeric)) {
      result[cleanCode] = numeric;
    }
  }
  return result;
}

function resolveAccountTowerElement(account: EconomyAccountPayload): {
  element: TowerElement;
  ownerType: TowerEconomyOwnerType;
} | null {
  const ownerType = String(account.ownerType || '').trim().toUpperCase();
  if (ownerType === 'EMITTER' || account.id === 'acc:emitter') {
    return { element: 'GENESIS', ownerType: 'EMITTER' };
  }
  if (ownerType !== 'TOWER') {
    return null;
  }

  const rawTower =
    account.towerElement ||
    account.ownerId ||
    (account.id.startsWith('acc:tower:') ? account.id.slice('acc:tower:'.length) : '');
  const profile = resolveTowerProfile(rawTower);
  if (!profile) return null;

  return { element: profile.element, ownerType: 'TOWER' };
}

@Injectable()
export class EconomyService {
  private readonly logger = new Logger(EconomyService.name);
  readonly economyApiUrl: string;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  private cache: TowerBalanceCache | null = null;
  private inFlight: Promise<TowerBalanceCache | null> | null = null;

  constructor(
    @Optional() @Inject(ECONOMY_SERVICE_OPTIONS) options?: EconomyServiceOptions,
  ) {
    this.economyApiUrl = (
      options?.baseUrl ||
      process.env.LEMON_ECONOMY_URL ||
      DEFAULT_ECONOMY_URL
    ).replace(/\/+$/, '');
    this.cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  async listTowerBalances(opts?: { refresh?: boolean }): Promise<TowerEconomyBalancesResponseDto> {
    const snapshot = await this.loadSnapshot(Boolean(opts?.refresh));
    if (!snapshot) {
      return {
        available: false,
        updatedAt: null,
        items: this.orderedTowers().map((tower) => this.buildEmptyBalance(tower.element, false, null)),
      };
    }

    return {
      available: true,
      updatedAt: snapshot.updatedAt,
      items: this.orderedTowers().map(
        (tower) =>
          snapshot.itemsByElement.get(tower.element) ??
          this.buildEmptyBalance(tower.element, true, snapshot.updatedAt),
      ),
    };
  }

  async getTowerBalance(
    slugOrElement: string,
    opts?: { refresh?: boolean },
  ): Promise<TowerEconomyBalanceDto> {
    const profile = resolveTowerProfile(slugOrElement);
    if (!profile) {
      throw new NotFoundException(`Башня '${slugOrElement}' не найдена.`);
    }

    const snapshot = await this.loadSnapshot(Boolean(opts?.refresh));
    if (!snapshot) {
      return this.buildEmptyBalance(profile.element, false, null);
    }

    return (
      snapshot.itemsByElement.get(profile.element) ??
      this.buildEmptyBalance(profile.element, true, snapshot.updatedAt)
    );
  }

  async getHeroBalance(
    actorId: string,
    opts?: { includeTest?: boolean },
  ): Promise<HeroEconomyBalanceDto> {
    const clean = actorId.trim();
    const includeTest = Boolean(opts?.includeTest);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const qs = includeTest ? '?ownerType=CHARACTER&includeTest=true' : '?ownerType=CHARACTER';
      const res = await this.fetchImpl(`${this.economyApiUrl}/api/economy/accounts${qs}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          actorId: clean,
          accountId: null,
          available: false,
          includeTest,
          balances: {},
          verifiedBalances: {},
          testDelta: {},
          effectiveBalances: {},
          updatedAt: null,
        };
      }
      const accounts = (await res.json()) as EconomyAccountPayload[];
      const normKey = clean.toLowerCase();
      const matched = (Array.isArray(accounts) ? accounts : []).find(
        (a) =>
          String(a.ownerId ?? '').toLowerCase() === normKey ||
          String(a.id ?? '').toLowerCase() === `acc:char:${normKey}` ||
          String(a.id ?? '').toLowerCase() === normKey,
      );
      const updatedAt = new Date().toISOString();
      if (!matched) {
        return {
          actorId: clean,
          accountId: `acc:char:${clean}`,
          available: true,
          includeTest,
          balances: {},
          verifiedBalances: {},
          testDelta: {},
          effectiveBalances: {},
          updatedAt,
        };
      }
      const balances = normalizeBalances(matched.balances);
      const verifiedBalances = normalizeBalances(matched.verifiedBalances ?? matched.balances);
      const testDelta = normalizeBalances(matched.testDelta);
      const effectiveBalances = normalizeBalances(matched.effectiveBalances ?? matched.balances);
      return {
        actorId: clean,
        accountId: matched.id || `acc:char:${clean}`,
        available: true,
        includeTest,
        balances: includeTest ? effectiveBalances : verifiedBalances,
        verifiedBalances,
        testDelta,
        effectiveBalances,
        updatedAt,
      };
    } catch {
      return {
        actorId: clean,
        accountId: null,
        available: false,
        includeTest,
        balances: {},
        verifiedBalances: {},
        testDelta: {},
        effectiveBalances: {},
        updatedAt: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  private orderedTowers() {
    return TOWERS_SEED.slice().sort(
      (a, b) => a.sortOrder - b.sortOrder || a.element.localeCompare(b.element),
    );
  }

  private buildEmptyBalance(
    towerElement: TowerElement,
    available: boolean,
    updatedAt: string | null,
  ): TowerEconomyBalanceDto {
    return {
      towerElement,
      accountId: null,
      ownerType: null,
      displayName: null,
      balances: {},
      available,
      updatedAt,
    };
  }

  private async loadSnapshot(forceRefresh: boolean): Promise<TowerBalanceCache | null> {
    const now = Date.now();
    if (!forceRefresh && this.cache && now - this.cache.fetchedAtMs < this.cacheTtlMs) {
      return this.cache;
    }

    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.fetchTowerSnapshot().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async fetchTowerSnapshot(): Promise<TowerBalanceCache | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(`${this.economyApiUrl}/api/economy/accounts`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!res.ok) {
        this.logger.warn(
          `Lemon Economy accounts fetch failed with HTTP ${res.status} (${this.economyApiUrl})`,
        );
        return this.cache;
      }

      const raw = (await res.json()) as EconomyAccountPayload[];
      const accounts = Array.isArray(raw) ? raw : [];
      const updatedAt = new Date().toISOString();
      const itemsByElement = new Map<TowerElement, TowerEconomyBalanceDto>();

      for (const account of accounts) {
        if (!account || typeof account !== 'object') continue;
        const resolved = resolveAccountTowerElement(account);
        if (!resolved) continue;

        itemsByElement.set(resolved.element, {
          towerElement: resolved.element,
          accountId: account.id || null,
          ownerType: resolved.ownerType,
          displayName: account.displayName?.trim() || null,
          balances: normalizeBalances(account.balances),
          available: true,
          updatedAt,
        });
      }

      const snapshot: TowerBalanceCache = {
        itemsByElement,
        updatedAt,
        fetchedAtMs: Date.now(),
      };
      this.cache = snapshot;
      return snapshot;
    } catch (err) {
      this.logger.debug(
        `Lemon Economy fetch skipped (${this.economyApiUrl}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return this.cache;
    } finally {
      clearTimeout(timer);
    }
  }
}
