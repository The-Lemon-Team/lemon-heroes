import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  ArenaTower,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
} from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import {
  getCardStatEntries,
  PORTFOLIO_WORK_TYPE_META,
  TOWER_META,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import {
  PortfolioItemModalComponent,
  PortfolioItemModalSavePayload,
} from './portfolio-item-modal.component';

@Component({
  selector: 'app-portfolio-catalog-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ActorAvatarComponent,
    SmoothImageDirective,
    PortfolioItemModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-catalog-page.component.html',
})
export class PortfolioCatalogPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly heroesApi = inject(HeroesApiService);

  protected readonly towerMeta = TOWER_META;
  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;
  protected readonly getMetricEntries = getCardStatEntries;
  protected readonly workTypeTabs: Array<{ id: 'ALL' | HeroPortfolioWorkType; label: string; icon: string }> = [
    { id: 'ALL', label: 'Все работы', icon: 'work_history' },
    { id: 'EXAMPLE', label: 'Примеры', icon: 'auto_awesome' },
    { id: 'SYNERGY', label: 'Синергия', icon: 'hub' },
    { id: 'CASE', label: 'Кейсы', icon: 'task_alt' },
    { id: 'CONCEPT', label: 'Концепты', icon: 'lightbulb' },
  ];

  readonly items = signal<HeroPortfolioItemDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly modalOpen = signal<boolean>(false);
  readonly editingItem = signal<HeroPortfolioItemDto | null>(null);
  readonly selectedWorkType = signal<'ALL' | HeroPortfolioWorkType>('ALL');
  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly filterHeroId = signal<string>('');
  readonly filterSkillId = signal<string>('');
  readonly synergyOnly = signal<boolean>(false);
  readonly searchQuery = signal<string>('');

  readonly skillNameById = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const hero of this.heroesApi.heroes()) {
      for (const s of hero.skills ?? []) {
        map[s.id] = s.name;
      }
    }
    return map;
  });

  readonly selectedHeroLabel = computed(() => {
    const raw = this.filterHeroId().trim().toLowerCase();
    if (!raw) return '';
    const match = this.heroesApi.heroes().find(
      (h) => h.id.toLowerCase() === raw || h.handle.toLowerCase() === raw,
    );
    return match ? match.name : this.filterHeroId();
  });

  readonly visibleItems = computed<HeroPortfolioItemDto[]>(() => {
    const wt = this.selectedWorkType();
    const tower = this.selectedTower();
    const synOnly = this.synergyOnly();
    const q = this.searchQuery().trim().toLowerCase();
    const names = this.skillNameById();

    return this.items().filter((item) => {
      if (wt !== 'ALL' && item.workType !== wt) return false;
      if (tower !== 'ALL' && item.heroTower !== tower) return false;
      if (synOnly && item.skillIds.length < 2) return false;
      if (!q) return true;
      const hay = [
        item.title,
        item.subtitle,
        item.description,
        item.heroName,
        item.era,
        item.style,
        ...item.tags,
        ...item.skillIds.map((id) => names[id] ?? id),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  });

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    this.route.queryParamMap.subscribe((params) => {
      this.filterHeroId.set(params.get('heroId') || '');
      this.filterSkillId.set(params.get('skillId') || '');
      void this.loadPortfolio();
    });
  }

  skillLabel(skillId: string): string {
    return this.skillNameById()[skillId] ?? skillId;
  }

  async loadPortfolio(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.heroesApi.listPortfolio({
        heroId: this.filterHeroId() || undefined,
        skillId: this.filterSkillId() || undefined,
      });
      this.items.set(list);
    } finally {
      this.loading.set(false);
    }
  }

  clearFilters(): void {
    this.filterHeroId.set('');
    this.filterSkillId.set('');
    this.selectedWorkType.set('ALL');
    this.selectedTower.set('ALL');
    this.synergyOnly.set(false);
    this.searchQuery.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { heroId: null, skillId: null },
      queryParamsHandling: 'merge',
    });
  }

  openCreate(): void {
    this.editingItem.set(null);
    this.modalOpen.set(true);
  }

  openEdit(item: HeroPortfolioItemDto): void {
    this.editingItem.set(item);
    this.modalOpen.set(true);
  }

  async handleSave(payload: PortfolioItemModalSavePayload): Promise<void> {
    this.saving.set(true);
    try {
      if (payload.editingId) {
        await this.heroesApi.updatePortfolioItem(payload.editingId, payload.data);
      } else {
        await this.heroesApi.createPortfolioItem(payload.data);
      }
      this.modalOpen.set(false);
      this.editingItem.set(null);
      await this.loadPortfolio();
    } finally {
      this.saving.set(false);
    }
  }

  async handleDelete(item: HeroPortfolioItemDto): Promise<void> {
    await this.heroesApi.deletePortfolioItem(item.id);
    await this.loadPortfolio();
  }
}
