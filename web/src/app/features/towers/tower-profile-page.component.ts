import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HeroPostDto, resolveTowerProfile, TowerDetailDto, TowerEconomyBalanceDto } from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';
import { EconomyService } from '../../core/services/economy.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { getAccentPillClasses, getFeedEventKindMeta, isAudioMedia, isVideoMedia, pluralizeRu } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { TowerBalanceStripComponent } from './tower-balance-strip.component';
import { TowerMembersListComponent } from './tower-members-list.component';

@Component({
  selector: 'app-tower-profile-page',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, TowerBalanceStripComponent, TowerMembersListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-profile-page.component.html',
})
export class TowerProfilePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly api = inject(HeroesApiService);
  protected readonly economy = inject(EconomyService);
  protected readonly accentPill = getAccentPillClasses;
  protected readonly eventKindMeta = getFeedEventKindMeta;
  protected readonly pluralizeRu = pluralizeRu;
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;
  protected readonly spaceWebUrl = environment.spaceWebUrl;
  protected readonly economyWebUrl = environment.economyWebUrl;

  readonly detail = signal<TowerDetailDto | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly balance = signal<TowerEconomyBalanceDto | null>(null);
  readonly loadingBalance = signal<boolean>(false);
  readonly towerFeed = signal<HeroPostDto[]>([]);
  readonly loadingFeed = signal<boolean>(false);
  readonly feedFilter = signal<'ALL' | 'POSTS' | 'EVENTS'>('ALL');

  readonly filteredTowerFeed = computed<HeroPostDto[]>(() => {
    const mode = this.feedFilter();
    const list = this.towerFeed();
    if (mode === 'ALL') return list;
    if (mode === 'POSTS') {
      return list.filter((p) => !p.eventKind || p.eventKind === 'manual');
    }
    return list.filter((p) => p.eventKind && p.eventKind !== 'manual');
  });

  private currentSlug = 'genesis';
  private loadSeq = 0;

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const slug = params.get('slug') || 'genesis';
        this.currentSlug = slug;
        void this.load(slug);
      });
  }

  refreshBalance(): void {
    void this.loadBalance(this.currentSlug, this.loadSeq, true);
  }

  private async load(slug: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.error.set(null);
    const seed = resolveTowerProfile(slug);
    this.balance.set(seed ? this.economy.getTowerBalance(seed.element) : null);
    void this.loadBalance(slug, seq, false);

    try {
      const detail = await this.api.getTower(slug);
      if (seq !== this.loadSeq) return;
      this.detail.set(detail);
      void this.loadTowerFeed(detail.tower.element, seq);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.error.set(err instanceof Error ? err.message : String(err));
      this.detail.set(null);
    } finally {
      if (seq === this.loadSeq) {
        this.loading.set(false);
      }
    }
  }

  private async loadBalance(slug: string, seq: number, refresh: boolean): Promise<void> {
    this.loadingBalance.set(true);
    try {
      const balance = await this.economy.loadTowerBalance(slug, { refresh });
      if (seq !== this.loadSeq) return;
      if (balance) {
        this.balance.set(balance);
      } else if (!this.balance()) {
        this.balance.set({
          towerElement: this.detail()?.tower.element ?? 'GENESIS',
          accountId: null,
          ownerType: null,
          displayName: null,
          balances: {},
          available: false,
          updatedAt: null,
        });
      }
    } finally {
      if (seq === this.loadSeq) {
        this.loadingBalance.set(false);
      }
    }
  }

  private async loadTowerFeed(towerElement: string, seq: number): Promise<void> {
    this.loadingFeed.set(true);
    try {
      const feed = await this.api.listFeed({ tower: towerElement, limit: 15 });
      if (seq !== this.loadSeq) return;
      this.towerFeed.set(feed);
    } catch {
      if (seq !== this.loadSeq) return;
      this.towerFeed.set([]);
    } finally {
      if (seq === this.loadSeq) {
        this.loadingFeed.set(false);
      }
    }
  }
}
