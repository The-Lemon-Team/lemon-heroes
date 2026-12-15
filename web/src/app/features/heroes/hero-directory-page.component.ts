import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ArenaActorCategory,
  ArenaTower,
  filterHeroCards,
  HERO_SPECIALIZATIONS,
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODES,
  HERO_WORK_MODE_META,
  HeroCardProfileDto,
  HeroSpecialization,
  HeroWorkMode,
  normalizeHeroSpecialization,
  normalizeHeroWorkMode,
} from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { ProfileService } from '../../core/services/profile.service';
import { getAccentPillClasses, getHeroRankBadge, TOWER_META } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { CreateHeroFormPayload, HeroCreateModalComponent } from './hero-create-modal.component';

@Component({
  selector: 'app-hero-directory-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent, HeroCreateModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-directory-page.component.html',
})
export class HeroDirectoryPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly profile = inject(ProfileService);
  protected readonly getAccentPillClasses = getAccentPillClasses;
  protected readonly getHeroRankBadge = getHeroRankBadge;
  protected readonly towerMeta = TOWER_META;
  protected readonly specializations = HERO_SPECIALIZATIONS;
  protected readonly specMeta = HERO_SPECIALIZATION_META;
  protected readonly workModes = HERO_WORK_MODES;
  protected readonly workModeMeta = HERO_WORK_MODE_META;

  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly selectedCategory = signal<'ALL' | ArenaActorCategory>('ALL');
  readonly selectedSpecialization = signal<'ALL' | HeroSpecialization>('ALL');
  readonly selectedWorkMode = signal<'ALL' | HeroWorkMode>('ALL');
  readonly showArchived = signal<boolean>(false);
  readonly archivedHeroes = signal<HeroCardProfileDto[]>([]);
  readonly createModalOpen = signal<boolean>(false);
  readonly savingHero = signal<boolean>(false);
  readonly searchQuery = signal<string>('');

  readonly filteredHeroes = computed<HeroCardProfileDto[]>(() => {
    const source = this.showArchived() ? this.archivedHeroes() : this.heroesApi.heroes();
    return filterHeroCards(source, {
      tower: this.selectedTower() === 'ALL' ? undefined : this.selectedTower(),
      category: this.selectedCategory() === 'ALL' ? undefined : this.selectedCategory(),
      specialization:
        this.selectedSpecialization() === 'ALL' ? undefined : this.selectedSpecialization(),
      workMode: this.selectedWorkMode() === 'ALL' ? undefined : this.selectedWorkMode(),
      search: this.searchQuery(),
    }) as HeroCardProfileDto[];
  });

  async toggleArchivedView(): Promise<void> {
    const next = !this.showArchived();
    this.showArchived.set(next);
    if (next) {
      const list = await this.heroesApi.loadHeroes({ status: 'ARCHIVED' });
      this.archivedHeroes.set(list);
    }
  }

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('search')?.trim();
      if (q) {
        this.searchQuery.set(q);
      }
      const spec = normalizeHeroSpecialization(params.get('specialization'));
      if (spec) {
        this.selectedSpecialization.set(spec);
      }
      const mode = normalizeHeroWorkMode(params.get('workMode'));
      if (mode) {
        this.selectedWorkMode.set(mode);
      }
    });
  }

  async handleCreateHero(payload: CreateHeroFormPayload): Promise<void> {
    this.savingHero.set(true);
    try {
      await this.heroesApi.createHero(payload);
      this.createModalOpen.set(false);
    } finally {
      this.savingHero.set(false);
    }
  }
}
