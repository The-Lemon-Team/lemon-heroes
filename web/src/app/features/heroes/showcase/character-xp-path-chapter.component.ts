import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import {
  GUILD_RANK_LEVEL_HINTS,
  TOWER_ELEMENT_META,
  TowerElement,
  computeLevelFromXp,
} from '@lemon/contracts';
import { getGuildRankLabel } from '@lemon/heroes-sdk';
import type { HeroPathwayEventDto } from '@lemon/heroes-sdk';
import type {
  HeroProgressionDto,
  HeroicPathResponseDto,
  SpacePresenceMapResponseDto,
  XpLedgerEntryDto,
} from '@lemon/space-sdk';
import { CharacterSpaceMapComponent } from './character-space-map.component';
import { pluralizeRu } from '../../../core/utils/hero-ui.utils';

@Component({
  selector: 'app-character-xp-path-chapter',
  standalone: true,
  imports: [CharacterSpaceMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-xp-path-chapter.component.html',
})
export class CharacterXpPathChapterComponent {
  readonly actorId = input.required<string>();
  readonly actorName = input<string>('');
  protected readonly pluralizeRu = pluralizeRu;
  readonly spacePath = input<(HeroicPathResponseDto & { spaceConnected?: boolean }) | null>(null);
  readonly spacePresenceMap = input<(SpacePresenceMapResponseDto & { spaceConnected?: boolean }) | null>(null);
  readonly progression = input<(HeroProgressionDto & { spaceConnected?: boolean }) | null>(null);
  readonly pathwayEvents = input<HeroPathwayEventDto[]>([]);

  readonly selectedSkillId = signal<string | null>(null);
  readonly selectedEntryId = signal<string | null>(null);

  readonly overall = computed(() => this.progression()?.overall ?? computeLevelFromXp(0));

  readonly activeZones = computed(() => this.spacePath()?.activeZones ?? []);

  readonly towerMasteryList = computed(() => {
    const byTower = this.progression()?.byTower ?? {};
    return (Object.entries(byTower) as Array<[TowerElement, ReturnType<typeof computeLevelFromXp>]>)
      .map(([tower, state]) => ({
        tower,
        meta: TOWER_ELEMENT_META[tower],
        state,
      }))
      .sort((a, b) => b.state.totalXp - a.state.totalXp);
  });

  readonly skillsSummary = computed(() => this.progression()?.bySkill ?? []);

  readonly filteredLedger = computed<XpLedgerEntryDto[]>(() => {
    const entries = this.progression()?.xpLedger ?? [];
    const skill = this.selectedSkillId();
    if (!skill) return entries;
    return entries.filter((e) => e.skillIds.includes(skill));
  });

  readonly suggestedRankLabel = computed(() => {
    const rank = this.progression()?.suggestedGuildRank ?? 'INITIATE';
    return getGuildRankLabel(rank);
  });

  readonly nextRankHint = computed(() => {
    const currentLvl = this.overall().level;
    const ascending = [...GUILD_RANK_LEVEL_HINTS].sort((a, b) => a.minLevel - b.minLevel);
    const next = ascending.find((h) => h.minLevel > currentLvl);
    if (!next) return null;
    return `след. ${getGuildRankLabel(next.rank)} на Lv.${next.minLevel}`;
  });

  toggleSkillFilter(skillId: string): void {
    this.selectedSkillId.update((cur) => (cur === skillId ? null : skillId));
  }

  toggleEntryDetails(entryId: string): void {
    this.selectedEntryId.update((cur) => (cur === entryId ? null : entryId));
  }

  zoneProgressPct(workPoints: number, targetPoints: number | null): number {
    if (!targetPoints || targetPoints <= 0) return workPoints > 0 ? 100 : 12;
    return Math.min(100, Math.round((workPoints / targetPoints) * 100));
  }

  towerBadge(tower: TowerElement | null): string {
    if (!tower) return '🌌 Космос';
    const m = TOWER_ELEMENT_META[tower];
    return `${m.emoji} ${m.label}`;
  }
}
