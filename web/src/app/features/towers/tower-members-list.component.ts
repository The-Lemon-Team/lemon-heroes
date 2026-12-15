import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ActorSkillDto,
  ArenaTower,
  GUILD_RANK_META,
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODE_META,
  type GuildRank,
  type HeroSpecialization,
  type HeroWorkMode,
} from '@lemon/heroes-sdk';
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
  tower?: ArenaTower | null;
  specialization?: HeroSpecialization;
  secondarySpecializations?: HeroSpecialization[];
  workMode?: HeroWorkMode;
  engineeringRole?: string | null;
  quote?: string | null;
  skills?: ActorSkillDto[];
}

export interface HoverPopoverPos {
  left: number;
  top: number;
}

const DEFAULT_VISIBLE_COUNT = 12;

@Component({
  selector: 'app-tower-members-list',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-members-list.component.html',
})
export class TowerMembersListComponent implements OnDestroy {
  readonly heroes = input.required<readonly TowerMemberItem[]>();
  readonly defaultVisibleCount = DEFAULT_VISIBLE_COUNT;
  readonly expanded = signal(false);
  readonly selectedSpecialization = signal<'ALL' | HeroSpecialization>('ALL');

  readonly hoveredHero = signal<TowerMemberItem | null>(null);
  readonly popoverPos = signal<HoverPopoverPos>({ left: 16, top: 16 });

  protected readonly specMeta = HERO_SPECIALIZATION_META;
  protected readonly workModeMeta = HERO_WORK_MODE_META;

  private openTimer: ReturnType<typeof setTimeout> | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly availableSpecializations = computed(() => {
    const counts = new Map<HeroSpecialization, number>();
    for (const h of this.heroes()) {
      const seen = new Set<HeroSpecialization>();
      if (h.specialization) seen.add(h.specialization);
      for (const sec of h.secondarySpecializations ?? []) seen.add(sec);
      for (const spec of seen) {
        counts.set(spec, (counts.get(spec) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        count,
        meta: HERO_SPECIALIZATION_META[id],
      }))
      .sort((a, b) => b.count - a.count || a.meta.label.localeCompare(b.meta.label));
  });

  readonly filteredHeroes = computed(() => {
    const spec = this.selectedSpecialization();
    const list = this.heroes();
    if (spec === 'ALL') return list;
    return list.filter(
      (h) => h.specialization === spec || (h.secondarySpecializations ?? []).includes(spec),
    );
  });

  readonly hasOverflow = computed(
    () => this.filteredHeroes().length > this.defaultVisibleCount,
  );

  readonly sortedHeroes = computed(() => {
    const spec = this.selectedSpecialization();
    return [...this.filteredHeroes()].sort((a, b) => {
      if (spec !== 'ALL') {
        const aPrim = a.specialization === spec ? 1 : 0;
        const bPrim = b.specialization === spec ? 1 : 0;
        if (aPrim !== bPrim) return bPrim - aPrim;
      }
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

  ngOnDestroy(): void {
    this.clearTimers();
  }

  private clearTimers(): void {
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  onMemberEnter(hero: TowerMemberItem, event: Event): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    const target = event.currentTarget as HTMLElement | null;
    const pos = this.computePopoverPosition(target);

    if (this.hoveredHero()?.id === hero.id) {
      this.popoverPos.set(pos);
      return;
    }
    if (this.openTimer) clearTimeout(this.openTimer);

    const delay = event.type === 'focusin' ? 0 : 90;
    if (delay === 0) {
      this.popoverPos.set(pos);
      this.hoveredHero.set(hero);
      return;
    }
    this.openTimer = setTimeout(() => {
      this.popoverPos.set(pos);
      this.hoveredHero.set(hero);
      this.openTimer = null;
    }, delay);
  }

  onMemberLeave(): void {
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => {
      this.hoveredHero.set(null);
      this.closeTimer = null;
    }, 150);
  }

  onPopoverEnter(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  onPopoverLeave(): void {
    this.onMemberLeave();
  }

  private computePopoverPosition(el: HTMLElement | null): HoverPopoverPos {
    const width = 320;
    const approxHeight = 250;
    const margin = 12;
    if (!el || typeof window === 'undefined') {
      return { left: margin, top: margin };
    }
    const rect = el.getBoundingClientRect();
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - width - margin);
    }
    if (left < margin) left = margin;

    let top = rect.bottom + 8;
    if (top + approxHeight > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - approxHeight - 8);
    }
    return { left: Math.round(left), top: Math.round(top) };
  }

  isMaster(hero: TowerMemberItem): boolean {
    return hero.guildRank === 'MASTER' || Boolean(hero.isLead);
  }

  heroRankText(hero: TowerMemberItem): string {
    return hero.guildRank ? GUILD_RANK_META[hero.guildRank].label : hero.rankLabel || '';
  }

  topSkills(hero: TowerMemberItem): ActorSkillDto[] {
    const skills = hero.skills ?? [];
    return [...skills]
      .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) || b.level - a.level)
      .slice(0, 4);
  }

  memberAriaLabel(hero: TowerMemberItem): string {
    const parts = [hero.name];
    if (hero.specialization) {
      parts.push(HERO_SPECIALIZATION_META[hero.specialization].label);
    }
    const rankText = this.heroRankText(hero);
    if (rankText) parts.push(rankText);
    if (hero.title) parts.push(hero.title);
    return parts.join(' · ');
  }
}
