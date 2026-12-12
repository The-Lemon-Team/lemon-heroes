import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUILD_RANK_META, type GuildRank } from '@lemon/heroes-sdk';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';

export interface TowerMemberItem {
  id: string;
  handle: string;
  name: string;
  title?: string | null;
  guildRank?: GuildRank;
  isLead?: boolean;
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

  readonly sortedHeroes = computed(() => {
    return [...this.heroes()].sort((a, b) => {
      const aLevel = a.guildRank ? GUILD_RANK_META[a.guildRank].level : a.isLead ? 5 : 1;
      const bLevel = b.guildRank ? GUILD_RANK_META[b.guildRank].level : b.isLead ? 5 : 1;
      return bLevel - aLevel;
    });
  });

  readonly visibleHeroes = computed(() => {
    const items = this.sortedHeroes();
    if (this.expanded() || items.length <= this.defaultVisibleCount) {
      return items;
    }
    return items.slice(0, this.defaultVisibleCount);
  });

  isMaster(hero: TowerMemberItem): boolean {
    return hero.guildRank === 'MASTER' || Boolean(hero.isLead);
  }

  memberTooltip(hero: TowerMemberItem): string {
    const parts = [hero.name];
    const rankText = hero.guildRank ? GUILD_RANK_META[hero.guildRank].label : hero.rankLabel;
    if (rankText) {
      parts.push(rankText);
    }
    if (hero.title) {
      parts.push(hero.title);
    }
    return parts.join(' · ');
  }
}
