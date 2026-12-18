import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODE_META,
  type HeroSpecialization,
  type HeroWorkMode,
} from '@lemon/heroes-sdk';

const MAX_COLLAPSED_SECONDARY = 5;

@Component({
  selector: 'app-character-roles-section',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-roles-section.component.html',
})
export class CharacterRolesSectionComponent {
  readonly actorId = input.required<string>();
  readonly specialization = input<HeroSpecialization | undefined>(undefined);
  readonly secondarySpecializations = input<HeroSpecialization[]>([]);
  readonly workMode = input<HeroWorkMode | undefined>(undefined);
  readonly engineeringRole = input<string | undefined>(undefined);
  readonly everydayRole = input<string | undefined>(undefined);

  protected readonly specMeta = HERO_SPECIALIZATION_META;
  protected readonly workModeMeta = HERO_WORK_MODE_META;

  readonly expandedAll = signal(false);

  readonly secondaryList = computed<HeroSpecialization[]>(() => {
    const primary = this.specialization();
    return (this.secondarySpecializations() ?? []).filter((s) => s !== primary);
  });

  readonly visibleSecondary = computed<HeroSpecialization[]>(() => {
    const list = this.secondaryList();
    if (this.expandedAll() || list.length <= MAX_COLLAPSED_SECONDARY) {
      return list;
    }
    return list.slice(0, MAX_COLLAPSED_SECONDARY);
  });

  readonly hiddenSecondaryCount = computed<number>(() =>
    Math.max(0, this.secondaryList().length - this.visibleSecondary().length),
  );

  readonly totalSpecializationsCount = computed<number>(
    () => (this.specialization() ? 1 : 0) + this.secondaryList().length,
  );

  readonly hasAnyRoleContent = computed<boolean>(
    () =>
      Boolean(this.specialization()) ||
      this.secondaryList().length > 0 ||
      Boolean(this.workMode()) ||
      Boolean(this.engineeringRole()?.trim()) ||
      Boolean(this.everydayRole()?.trim()),
  );

  toggleExpanded(): void {
    this.expandedAll.update((v) => !v);
  }
}
