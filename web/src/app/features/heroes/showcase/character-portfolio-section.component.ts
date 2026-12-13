import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ActorSkillDto, HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../../core/directives/smooth-image.directive';
import { ActorSkill } from '../../../core/models/showcase.models';
import {
  getCardStatEntries,
  PORTFOLIO_WORK_TYPE_META,
} from '../../../core/utils/hero-ui.utils';
import { PortfolioDetailModalComponent } from '../../portfolio/portfolio-detail-modal.component';

@Component({
  selector: 'app-character-portfolio-section',
  standalone: true,
  imports: [RouterLink, SmoothImageDirective, PortfolioDetailModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-portfolio-section.component.html',
})
export class CharacterPortfolioSectionComponent {
  readonly actorId = input.required<string>();
  readonly actorName = input.required<string>();
  readonly skills = input<ActorSkill[]>([]);
  readonly portfolio = input<HeroPortfolioItemDto[]>([]);
  readonly selectedSkillId = input<string | null>(null);

  readonly selectSkillId = output<string | null>();
  readonly createWork = output<string | null>();
  readonly editWork = output<HeroPortfolioItemDto>();
  readonly deleteWork = output<HeroPortfolioItemDto>();

  readonly synergyOnly = signal<boolean>(false);
  readonly previewWork = signal<HeroPortfolioItemDto | null>(null);

  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;
  protected readonly getMetricEntries = getCardStatEntries;

  readonly skillLookup = computed<Record<string, ActorSkillDto>>(() => {
    const map: Record<string, ActorSkillDto> = {};
    for (const s of this.skills()) {
      map[s.id] = s;
    }
    return map;
  });

  readonly skillNameMap = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const s of this.skills()) {
      map[s.id] = s.name;
    }
    return map;
  });

  readonly activeSkill = computed<ActorSkill | null>(() => {
    const id = this.selectedSkillId();
    if (!id) return null;
    return this.skills().find((s) => s.id === id) ?? null;
  });

  readonly synergyCount = computed(() =>
    this.portfolio().filter((w) => w.skillIds.length >= 2).length,
  );

  readonly visibleWorks = computed<HeroPortfolioItemDto[]>(() => {
    const skillId = this.selectedSkillId();
    const onlySyn = this.synergyOnly();
    return this.portfolio().filter((item) => {
      if (skillId && !item.skillIds.includes(skillId)) return false;
      if (onlySyn && item.skillIds.length < 2) return false;
      return true;
    });
  });

  skillLabel(skillId: string): string {
    return this.skillNameMap()[skillId] ?? skillId;
  }

  toggleSkillFilter(skillId: string): void {
    this.selectSkillId.emit(this.selectedSkillId() === skillId ? null : skillId);
  }

  openEditFromPreview(work: HeroPortfolioItemDto): void {
    this.previewWork.set(null);
    this.editWork.emit(work);
  }
}
