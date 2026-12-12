import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { CollectibleHeroCardDto, HeroCardType } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import {
  getCardOverlayRarityBadgeClass,
  getCardStatEntries,
  getHeroCardTypeMeta,
  getLoreLegendarityLabel,
  HERO_CARD_TYPE_TABS,
  TOWER_META,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { CardCreateModalComponent, CreateCardFormPayload } from './card-create-modal.component';

@Component({
  selector: 'app-card-store-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent, CardCreateModalComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-store-page.component.html',
})
export class CardStorePageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly towerMeta = TOWER_META;
  protected readonly cardTypeTabs = HERO_CARD_TYPE_TABS;
  protected readonly getHeroCardTypeMeta = getHeroCardTypeMeta;
  protected readonly getLoreLegendarityLabel = getLoreLegendarityLabel;
  protected readonly rarityBadgeClass = getCardOverlayRarityBadgeClass;
  protected readonly getCardStatEntries = getCardStatEntries;

  readonly cards = signal<CollectibleHeroCardDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly createModalOpen = signal<boolean>(false);
  readonly selectedType = signal<'ALL' | HeroCardType>('ALL');
  readonly filterHeroId = signal<string>('');
  readonly searchQuery = signal<string>('');

  readonly visibleCards = computed<CollectibleHeroCardDto[]>(() => {
    const selected = this.selectedType();
    const q = this.searchQuery().trim().toLowerCase();
    return this.cards().filter((c) => {
      if (selected === 'ERA') {
        if (c.cardType !== 'ERA' && c.cardType !== 'SKIN') return false;
      } else if (selected !== 'ALL' && c.cardType !== selected) {
        return false;
      }
      if (!q) return true;
      const hay = [
        c.title,
        c.subtitle,
        c.description,
        c.heroName,
        c.era,
        c.style,
        ...(c.tags ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  });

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
      const selected = this.selectedType();
      const list = await this.heroesApi.listCards({
        heroId: this.filterHeroId() || undefined,
        cardType: selected === 'ALL' || selected === 'ERA' ? undefined : selected,
        search: this.searchQuery().trim() || undefined,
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
}
