import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SKILL_CATEGORY_META } from '../../core/utils/hero-ui.utils';
import type {
  PortfolioCardTheme,
  PortfolioMetricViewModel,
  PortfolioSkillChipViewModel,
} from './portfolio-card-theme.utils';

@Component({
  selector: 'app-portfolio-detail-insights',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-detail-insights.component.html',
})
export class PortfolioDetailInsightsComponent {
  readonly metrics = input<PortfolioMetricViewModel[]>([]);
  readonly skills = input<PortfolioSkillChipViewModel[]>([]);
  readonly theme = input.required<PortfolioCardTheme>();
  readonly prompt = input<string | null>(null);
  readonly tags = input<string[]>([]);
  readonly resultUrl = input<string | null>(null);
  readonly copiedPrompt = input<boolean>(false);

  readonly selectSkill = output<string>();
  readonly copyPrompt = output<string>();

  protected readonly skillCategoryMeta = SKILL_CATEGORY_META;
  protected readonly levelDots = [1, 2, 3, 4, 5] as const;
}
