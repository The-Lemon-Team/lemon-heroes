import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  GUILD_RANK_META,
  GUILD_RANK_ORDER,
  type GuildRank,
} from '@lemon/heroes-sdk';
import type { HeroEditDraft } from './hero-edit.models';

@Component({
  selector: 'app-hero-edit-rank-section',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-edit-rank-section.component.html',
})
export class HeroEditRankSectionComponent {
  readonly draft = input.required<HeroEditDraft>();
  readonly currentRank = input.required<GuildRank>();
  readonly canChangeRank = input<boolean>(false);

  readonly ranks = GUILD_RANK_ORDER.map((id) => GUILD_RANK_META[id]);

  readonly currentMeta = computed(() => GUILD_RANK_META[this.currentRank()] ?? GUILD_RANK_META.INITIATE);
  readonly selectedMeta = computed(() => GUILD_RANK_META[this.draft().guildRank] ?? GUILD_RANK_META.INITIATE);
}
