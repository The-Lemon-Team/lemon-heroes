import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import {
  getCardStatEntries,
  PORTFOLIO_WORK_TYPE_META,
  TOWER_META,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { getPortfolioCardTheme } from './portfolio-card-theme.utils';

@Component({
  selector: 'app-portfolio-catalog-card',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-catalog-card.component.html',
})
export class PortfolioCatalogCardComponent {
  readonly item = input.required<HeroPortfolioItemDto>();
  readonly skillNameById = input<Record<string, string>>({});

  readonly openDetail = output<HeroPortfolioItemDto>();
  readonly editItem = output<HeroPortfolioItemDto>();
  readonly selectSkill = output<string>();

  protected readonly towerMeta = TOWER_META;
  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;

  readonly theme = computed(() => getPortfolioCardTheme(this.item().workType));
  readonly metricEntries = computed(() => getCardStatEntries(this.item().metrics, 3));

  skillLabel(skillId: string): string {
    return this.skillNameById()[skillId] ?? skillId;
  }

  onCardActivate(): void {
    this.openDetail.emit(this.item());
  }

  onSkillClick(event: MouseEvent, skillId: string): void {
    event.stopPropagation();
    this.selectSkill.emit(skillId);
  }

  onEditClick(event: MouseEvent): void {
    event.stopPropagation();
    this.editItem.emit(this.item());
  }
}
