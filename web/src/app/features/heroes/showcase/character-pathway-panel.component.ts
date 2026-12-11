import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { HeroPathwayEventDto, TowerAchievementDto } from '@lemon/heroes-sdk';

@Component({
  selector: 'app-character-pathway-panel',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-pathway-panel.component.html',
})
export class CharacterPathwayPanelComponent {
  readonly pathwayEvents = input<HeroPathwayEventDto[]>([]);
  readonly heroAchievements = input<TowerAchievementDto[]>([]);
}
