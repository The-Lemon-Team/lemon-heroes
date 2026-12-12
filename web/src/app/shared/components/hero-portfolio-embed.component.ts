import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { PORTFOLIO_WORK_TYPE_META } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from './actor-avatar.component';

@Component({
  selector: 'app-hero-portfolio-embed',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-portfolio-embed.component.html',
})
export class HeroPortfolioEmbedComponent {
  readonly item = input.required<HeroPortfolioItemDto>();
  readonly skillNameMap = input<Record<string, string>>({});
  readonly compact = input<boolean>(false);
  readonly removable = input<boolean>(false);

  readonly remove = output<void>();

  readonly typeMeta = computed(
    () => PORTFOLIO_WORK_TYPE_META[this.item().workType] ?? PORTFOLIO_WORK_TYPE_META.EXAMPLE,
  );

  skillLabel(skillId: string): string {
    return this.skillNameMap()[skillId] ?? skillId;
  }
}
