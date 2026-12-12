import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CollectibleHeroCardDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import {
  getCardRarityBadgeClass,
  getHeroCardTypeMeta,
  getLoreLegendarityLabel,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from './actor-avatar.component';

@Component({
  selector: 'app-hero-card-embed',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-card-embed.component.html',
})
export class HeroCardEmbedComponent {
  readonly card = input.required<CollectibleHeroCardDto>();
  readonly compact = input<boolean>(false);
  readonly removable = input<boolean>(false);

  readonly remove = output<void>();

  readonly typeMeta = computed(() => getHeroCardTypeMeta(this.card().cardType));
  readonly rarityClass = computed(() => getCardRarityBadgeClass(this.card().rarity));
  readonly legendarityLabel = computed(() => getLoreLegendarityLabel(this.card().rarity));
}
