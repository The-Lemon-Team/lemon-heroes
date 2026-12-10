import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { CollectibleHeroCardDto, HeroCardRarity, HeroCardType } from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { TOWER_META } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { CardCreateModalComponent, CreateCardFormPayload } from './card-create-modal.component';

@Component({
  selector: 'app-card-store-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent, CardCreateModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-store-page.component.html',
})
export class CardStorePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly towerMeta = TOWER_META;

  readonly cards = signal<CollectibleHeroCardDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly createModalOpen = signal<boolean>(false);
  readonly selectedType = signal<'ALL' | HeroCardType>('ALL');
  readonly filterHeroId = signal<string>('');
  searchQuery = '';

  readonly selectedHeroLabel = computed(() => {
    const raw = this.filterHeroId().trim();
    if (!raw) return '';
    const lower = raw.toLowerCase();
    const match = this.heroesApi.heroes().find(
      (h) => h.id.toLowerCase() === lower || h.handle.toLowerCase() === lower,
    );
    return match ? match.name : raw;
  });

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    this.route.queryParamMap.subscribe((params) => {
      this.filterHeroId.set(params.get('heroId') || '');
      void this.loadCards();
    });
  }

  clearHeroFilter(): void {
    const hadQueryParam = this.route.snapshot.queryParamMap.has('heroId');
    this.filterHeroId.set('');
    if (hadQueryParam) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { heroId: null },
        queryParamsHandling: 'merge',
      });
    } else {
      void this.loadCards();
    }
  }

  async loadCards(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.heroesApi.listCards({
        heroId: this.filterHeroId() || undefined,
        cardType: this.selectedType() === 'ALL' ? undefined : this.selectedType(),
        search: this.searchQuery.trim() || undefined,
      });
      this.cards.set(list);
    } finally {
      this.loading.set(false);
    }
  }

  setType(type: 'ALL' | HeroCardType): void {
    this.selectedType.set(type);
    void this.loadCards();
  }

  async handleCreateCard(payload: CreateCardFormPayload): Promise<void> {
    this.saving.set(true);
    try {
      await this.heroesApi.createCard(payload);
      this.createModalOpen.set(false);
      await this.loadCards();
    } finally {
      this.saving.set(false);
    }
  }

  rarityBadgeClass(rarity: HeroCardRarity): string {
    switch (rarity) {
      case 'MYTHIC':
        return 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40';
      case 'EPIC':
        return 'bg-violet-500/20 text-violet-800 dark:text-violet-200 border-violet-500/40';
      case 'RARE':
        return 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border-cyan-500/40';
      default:
        return 'bg-surface-container-high text-on-surface-variant border-outline-variant/30';
    }
  }
}
