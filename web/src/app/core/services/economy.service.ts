import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  TowerEconomyBalanceDto,
  TowerEconomyBalancesResponseDto,
  TowerElement,
} from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class EconomyService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  private inFlightAll: Promise<TowerEconomyBalancesResponseDto | null> | null = null;

  readonly towerBalances = signal<Partial<Record<TowerElement, TowerEconomyBalanceDto>>>({});
  readonly loadingTowers = signal<boolean>(false);
  readonly available = signal<boolean>(true);
  readonly updatedAt = signal<string | null>(null);

  getTowerBalance(element: TowerElement): TowerEconomyBalanceDto | null {
    return this.towerBalances()[element] ?? null;
  }

  async loadTowerBalances(opts?: { refresh?: boolean }): Promise<TowerEconomyBalancesResponseDto | null> {
    if (!opts?.refresh && this.inFlightAll) {
      return this.inFlightAll;
    }

    const request = this.fetchAllTowerBalances(Boolean(opts?.refresh)).finally(() => {
      if (this.inFlightAll === request) {
        this.inFlightAll = null;
      }
    });
    if (!opts?.refresh) {
      this.inFlightAll = request;
    }
    return request;
  }

  async loadTowerBalance(
    slugOrElement: string,
    opts?: { refresh?: boolean },
  ): Promise<TowerEconomyBalanceDto | null> {
    const clean = slugOrElement.trim();
    if (!clean) return null;

    let params = new HttpParams();
    if (opts?.refresh) {
      params = params.set('refresh', 'true');
    }

    try {
      const dto = await firstValueFrom(
        this.http.get<TowerEconomyBalanceDto>(
          `${this.base}/economy/towers/${encodeURIComponent(clean)}`,
          { params },
        ),
      );
      this.towerBalances.update((current) => ({
        ...current,
        [dto.towerElement]: dto,
      }));
      this.available.set(dto.available);
      if (dto.updatedAt) {
        this.updatedAt.set(dto.updatedAt);
      }
      return dto;
    } catch {
      this.available.set(false);
      return null;
    }
  }

  private async fetchAllTowerBalances(refresh: boolean): Promise<TowerEconomyBalancesResponseDto | null> {
    this.loadingTowers.set(true);
    let params = new HttpParams();
    if (refresh) {
      params = params.set('refresh', 'true');
    }

    try {
      const response = await firstValueFrom(
        this.http.get<TowerEconomyBalancesResponseDto>(`${this.base}/economy/towers`, { params }),
      );
      const nextMap: Partial<Record<TowerElement, TowerEconomyBalanceDto>> = {};
      for (const item of response.items ?? []) {
        nextMap[item.towerElement] = item;
      }
      this.towerBalances.set(nextMap);
      this.available.set(Boolean(response.available));
      this.updatedAt.set(response.updatedAt ?? null);
      return response;
    } catch {
      this.available.set(false);
      return null;
    } finally {
      this.loadingTowers.set(false);
    }
  }
}
