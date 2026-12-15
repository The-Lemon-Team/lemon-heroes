import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ALL_HERO_AVATAR_SVGS,
  HERO_SPECIALIZATIONS,
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODES,
  HERO_WORK_MODE_META,
  type ArenaAccentColor,
  type ArenaActorCategory,
  type ArenaTower,
  type HeroCardProfileDto,
  type HeroSpecialization,
} from '@lemon/heroes-sdk';
import { HeroesApiService } from '../../../core/services/heroes-api.service';
import { ProfileService } from '../../../core/services/profile.service';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';
import {
  createEmptyHeroEditDraft,
  editDraftToUpdatePayload,
  type HeroEditDraft,
  heroProfileToEditDraft,
} from './hero-edit.models';
import { HeroEditRankSectionComponent } from './hero-edit-rank-section.component';
import { HeroEditTraitsSectionComponent } from './hero-edit-traits-section.component';

@Component({
  selector: 'app-hero-edit-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ActorAvatarComponent,
    HeroEditRankSectionComponent,
    HeroEditTraitsSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-edit-page.component.html',
})
export class HeroEditPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heroesApi = inject(HeroesApiService);
  private readonly profile = inject(ProfileService);

  readonly actorId = signal<string>('');
  readonly hero = signal<HeroCardProfileDto | null>(null);
  readonly loading = signal<boolean>(true);
  readonly saving = signal<boolean>(false);
  readonly errorMsg = signal<string | null>(null);
  readonly savedBanner = signal<string | null>(null);

  readonly canChangeRank = computed(() => {
    const target = this.hero();
    if (!target) return false;
    const pid = this.profile.activeProfileId();
    const activeProfile = this.profile.profiles().find((p) => p.id === pid);
    if (activeProfile?.isAdmin) return true;
    if (!pid) return false;
    return this.heroesApi
      .heroes()
      .some(
        (h) =>
          h.ownerProfileId === pid &&
          (h.guildRank === 'MASTER' || h.isLead) &&
          (!h.tower || h.tower === target.tower),
      );
  });

  draft: HeroEditDraft = createEmptyHeroEditDraft();

  readonly categories: ArenaActorCategory[] = ['HUMAN', 'MYTHIC', 'CYBER', 'SAGE'];
  readonly towers: Array<{ id: '' | ArenaTower; label: string }> = [
    { id: '', label: 'Без башни (GENESIS)' },
    { id: 'FIRE', label: 'FIRE · Башня Огня' },
    { id: 'AIR', label: 'AIR · Башня Воздуха' },
    { id: 'EARTH', label: 'EARTH · Башня Земли' },
    { id: 'WATER', label: 'WATER · Башня Воды' },
  ];
  readonly accentColors: ArenaAccentColor[] = ['violet', 'amber', 'emerald', 'indigo', 'rose', 'cyan'];
  readonly avatarKeys = Object.keys(ALL_HERO_AVATAR_SVGS).sort();
  readonly specializations = HERO_SPECIALIZATIONS;
  readonly specMeta = HERO_SPECIALIZATION_META;
  readonly workModes = HERO_WORK_MODES;
  readonly workModeMeta = HERO_WORK_MODE_META;

  setPrimarySpecialization(spec: '' | HeroSpecialization): void {
    this.draft.specialization = spec;
    if (spec) {
      this.draft.secondarySpecializations = (this.draft.secondarySpecializations ?? []).filter(
        (item) => item !== spec,
      );
    }
  }

  isSecondarySpecialization(spec: HeroSpecialization): boolean {
    return (this.draft.secondarySpecializations ?? []).includes(spec);
  }

  toggleSecondarySpecialization(spec: HeroSpecialization): void {
    if (this.draft.specialization === spec) return;
    const current = this.draft.secondarySpecializations ?? [];
    this.draft.secondarySpecializations = current.includes(spec)
      ? current.filter((item) => item !== spec)
      : [...current, spec];
  }

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('actorId') || '';
        this.actorId.set(id);
        this.savedBanner.set(null);
        void this.loadHero(id);
      });
  }

  async loadHero(idOrHandle: string): Promise<void> {
    if (!idOrHandle) return;
    this.loading.set(true);
    this.errorMsg.set(null);
    try {
      const loaded = await this.heroesApi.getHero(idOrHandle);
      this.hero.set(loaded);
      this.draft = heroProfileToEditDraft(loaded);
    } catch (err) {
      this.hero.set(null);
      this.errorMsg.set(err instanceof Error ? err.message : 'Не удалось загрузить профиль героя.');
    } finally {
      this.loading.set(false);
    }
  }

  resetDraft(): void {
    const current = this.hero();
    if (!current) return;
    this.draft = heroProfileToEditDraft(current);
    this.errorMsg.set(null);
    this.savedBanner.set(null);
  }

  async saveChanges(): Promise<void> {
    const current = this.hero();
    if (!current || this.saving()) return;
    if (!this.draft.name.trim()) {
      this.errorMsg.set('Имя персонажа не может быть пустым.');
      return;
    }

    this.saving.set(true);
    this.errorMsg.set(null);
    this.savedBanner.set(null);
    try {
      const updated = await this.heroesApi.updateHero(
        current.id,
        editDraftToUpdatePayload(this.draft, current.guildRank),
      );
      this.hero.set(updated);
      this.draft = heroProfileToEditDraft(updated);
      this.savedBanner.set('Настройки персонажа сохранены.');
    } catch (err: any) {
      this.errorMsg.set(
        err?.error?.message || err?.message || 'Ошибка при сохранении настроек персонажа.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
