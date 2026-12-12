import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ArenaActorCategory,
  ArenaTower,
  filterHeroCards,
  HeroCardProfileDto,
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

  readonly selectedTower = signal<'ALL' | ArenaTower>('ALL');
  readonly selectedCategory = signal<'ALL' | ArenaActorCategory>('ALL');
  readonly createModalOpen = signal<boolean>(false);
  readonly savingHero = signal<boolean>(false);
  readonly searchQuery = signal<string>('');

  readonly filteredHeroes = computed<HeroCardProfileDto[]>(() => {
    return filterHeroCards(this.heroesApi.heroes(), {
      tower: this.selectedTower() === 'ALL' ? undefined : this.selectedTower(),
      category: this.selectedCategory() === 'ALL' ? undefined : this.selectedCategory(),
      search: this.searchQuery(),
    }) as HeroCardProfileDto[];
  });

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    this.route.queryParamMap.subscribe((params) => {
      const q = params.get('search')?.trim();
      if (q) {
        this.searchQuery.set(q);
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
