import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CollectibleHeroCardDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../../core/directives/smooth-image.directive';
import {
  getCardOverlayRarityBadgeClass,
  getCardStatEntries,
  getHeroCardTypeMeta,
  getLoreLegendarityLabel,
} from '../../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';

@Component({
  selector: 'app-character-cards-shelf',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-cards-shelf.component.html',
})
export class CharacterCardsShelfComponent {
  protected readonly rarityBadgeClass = getCardOverlayRarityBadgeClass;
  protected readonly getHeroCardTypeMeta = getHeroCardTypeMeta;
  protected readonly getLoreLegendarityLabel = getLoreLegendarityLabel;
  protected readonly getCardStatEntries = getCardStatEntries;

  readonly actorId = input.required<string>();
  readonly actorName = input.required<string>();
  readonly actorAvatarIcon = input<string>('alexey');
  readonly actorAvatarImageUrl = input<string | null | undefined>(null);
  readonly cards = input<CollectibleHeroCardDto[]>([]);

  readonly selectedTheme = signal<'ALL' | 'cyberpunk' | 'lemon-team'>('ALL');

  readonly hasThemeFilters = computed(() => {
    const list = this.cards();
    return (
      list.some((c) => this.matchesTheme(c, 'cyberpunk')) &&
      list.some((c) => this.matchesTheme(c, 'lemon-team'))
    );
  });

  readonly filteredCards = computed(() => {
    const theme = this.selectedTheme();
    const list = this.cards();
    if (theme === 'ALL') return list;
    return list.filter((c) => this.matchesTheme(c, theme));
  });

  private matchesTheme(card: CollectibleHeroCardDto, theme: 'cyberpunk' | 'lemon-team'): boolean {
    const era = (card.era || '').toLowerCase();
    const tags = (card.tags || []).map((t) => t.toLowerCase());
    return era.includes(theme) || tags.includes(theme);
  }
}
