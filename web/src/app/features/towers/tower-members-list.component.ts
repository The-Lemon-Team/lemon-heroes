import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';

export interface TowerMemberItem {
  id: string;
  handle: string;
  name: string;
  title?: string | null;
  rankLabel?: string | null;
  avatarIcon: string;
  avatarImageUrl?: string | null;
}

const DEFAULT_VISIBLE_COUNT = 12;

@Component({
  selector: 'app-tower-members-list',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-members-list.component.html',
})
export class TowerMembersListComponent {
  readonly heroes = input.required<readonly TowerMemberItem[]>();
  readonly defaultVisibleCount = DEFAULT_VISIBLE_COUNT;
  readonly expanded = signal(false);

  readonly hasOverflow = computed(
    () => this.heroes().length > this.defaultVisibleCount,
  );

  readonly visibleHeroes = computed(() => {
    const items = this.heroes();
    if (this.expanded() || items.length <= this.defaultVisibleCount) {
      return items;
    }
    return items.slice(0, this.defaultVisibleCount);
  });

  memberTooltip(hero: TowerMemberItem): string {
    const parts = [hero.name];
    if (hero.rankLabel) {
      parts.push(hero.rankLabel);
    }
    if (hero.title) {
      parts.push(hero.title);
    }
    return parts.join(' · ');
  }
}
