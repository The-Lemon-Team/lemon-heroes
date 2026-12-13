import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import {
  ACHIEVEMENT_RARITIES,
  ACHIEVEMENT_RARITY_META,
  AchievementRarity,
  TOWER_ELEMENT_META,
  normalizeAchievementRarity,
  normalizeTowerElement,
} from '@lemon/contracts';
import type { TowerAchievementDto } from '@lemon/heroes-sdk';
import type { AchievementGrantDto } from '@lemon/space-sdk';

export interface UnifiedAchievementCard {
  id: string;
  title: string;
  description: string;
  reason: string | null;
  icon: string;
  imageUrl: string | null;
  rarity: AchievementRarity;
  rarityLabel: string;
  points: number;
  towerLabel: string | null;
  towerEmoji: string | null;
  sourceProject: string;
  issuer: string;
  epochIds: string[];
  skillIds: string[];
  coRecipientsCount: number;
  coRecipientNames: string[];
  pointId: string | null;
  rewardId: string | null;
  issuedAt: string;
}

@Component({
  selector: 'app-character-achievements-chapter',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-achievements-chapter.component.html',
})
export class CharacterAchievementsChapterComponent {
  readonly actorId = input.required<string>();
  readonly actorName = input<string>('');
  readonly spaceGrants = input<AchievementGrantDto[]>([]);
  readonly towerAchievements = input<TowerAchievementDto[]>([]);
  readonly spaceConnected = input<boolean>(false);

  readonly rarityFilter = signal<AchievementRarity | 'ALL'>('ALL');
  readonly rarities = ACHIEVEMENT_RARITIES;
  readonly rarityMeta = ACHIEVEMENT_RARITY_META;

  readonly unifiedAchievements = computed<UnifiedAchievementCard[]>(() => {
    const currentId = this.actorId().trim().toLowerCase();
    const out: UnifiedAchievementCard[] = [];
    const seenKeys = new Set<string>();

    for (const g of this.spaceGrants()) {
      const rarity = normalizeAchievementRarity(g.rarity);
      const tower = normalizeTowerElement(g.towerElement);
      const towerMeta = tower ? TOWER_ELEMENT_META[tower] : null;
      const coIds = g.recipientActorIds.filter((id) => id.trim().toLowerCase() !== currentId);
      const coNames = coIds.map((id) => g.recipientNames[id] || id);
      seenKeys.add(g.title.trim().toLowerCase());

      out.push({
        id: g.id,
        title: g.title,
        description: g.description,
        reason: g.reason && g.reason !== g.description ? g.reason : null,
        icon: g.icon || '🏆',
        imageUrl: g.imageUrl,
        rarity,
        rarityLabel: ACHIEVEMENT_RARITY_META[rarity].label,
        points: g.points,
        towerLabel: towerMeta?.label ?? null,
        towerEmoji: towerMeta?.emoji ?? null,
        sourceProject: g.sourceProject,
        issuer: g.issuer,
        epochIds: g.epochIds,
        skillIds: g.skillIds,
        coRecipientsCount: coIds.length,
        coRecipientNames: coNames,
        pointId: g.pointId,
        rewardId: g.rewardId,
        issuedAt: g.issuedAt,
      });
    }

    for (const a of this.towerAchievements()) {
      const dedup = a.title.trim().toLowerCase();
      if (seenKeys.has(dedup)) continue;
      seenKeys.add(dedup);

      const rarity = normalizeAchievementRarity(a.rarity);
      const tower = normalizeTowerElement(a.towerElement);
      const towerMeta = tower ? TOWER_ELEMENT_META[tower] : null;
      const coRecipients = (a.recipients ?? []).filter(
        (r) => r.heroId.trim().toLowerCase() !== currentId,
      );

      out.push({
        id: a.id,
        title: a.title,
        description: a.description,
        reason: null,
        icon: a.badgeIcon || '🏅',
        imageUrl: a.imageUrl || null,
        rarity,
        rarityLabel: ACHIEVEMENT_RARITY_META[rarity].label,
        points: ACHIEVEMENT_RARITY_META[rarity].defaultPoints,
        towerLabel: towerMeta?.label ?? null,
        towerEmoji: towerMeta?.emoji ?? null,
        sourceProject: 'lemon-heroes',
        issuer: a.awardedByName || 'Башня',
        epochIds: [],
        skillIds: [],
        coRecipientsCount: coRecipients.length,
        coRecipientNames: coRecipients.map((r) => r.heroName),
        pointId: null,
        rewardId: null,
        issuedAt: a.createdAt,
      });
    }

    return out.sort(
      (a, b) =>
        ACHIEVEMENT_RARITY_META[b.rarity].order - ACHIEVEMENT_RARITY_META[a.rarity].order ||
        b.issuedAt.localeCompare(a.issuedAt),
    );
  });

  readonly filteredAchievements = computed(() => {
    const f = this.rarityFilter();
    const list = this.unifiedAchievements();
    return f === 'ALL' ? list : list.filter((a) => a.rarity === f);
  });

  readonly totalXpFromAchievements = computed(() =>
    this.unifiedAchievements().reduce((acc, a) => acc + a.points, 0),
  );

  readonly rarityCounts = computed<Record<AchievementRarity, number>>(() => {
    const counts: Record<AchievementRarity, number> = {
      COMMON: 0,
      RARE: 0,
      EPIC: 0,
      LEGENDARY: 0,
    };
    for (const a of this.unifiedAchievements()) {
      counts[a.rarity] += 1;
    }
    return counts;
  });

  rarityCardClass(rarity: AchievementRarity): string {
    switch (rarity) {
      case 'LEGENDARY':
        return 'border-amber-400/55 bg-gradient-to-br from-amber-500/12 via-surface-container-low to-orange-500/8';
      case 'EPIC':
        return 'border-violet-400/50 bg-gradient-to-br from-violet-500/12 via-surface-container-low to-fuchsia-500/8';
      case 'RARE':
        return 'border-sky-400/45 bg-gradient-to-br from-sky-500/10 via-surface-container-low to-cyan-500/5';
      default:
        return 'border-outline-variant/35 bg-surface-container-low';
    }
  }

  rarityPillClass(rarity: AchievementRarity): string {
    switch (rarity) {
      case 'LEGENDARY':
        return 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-400/40';
      case 'EPIC':
        return 'bg-violet-500/20 text-violet-600 dark:text-violet-300 border-violet-400/40';
      case 'RARE':
        return 'bg-sky-500/20 text-sky-600 dark:text-sky-300 border-sky-400/40';
      default:
        return 'bg-surface-container-high text-on-surface-variant border-outline-variant/30';
    }
  }
}
