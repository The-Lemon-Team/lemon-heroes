import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { HeroCardProfileDto, HeroRelationDto, HeroRelationType } from '@lemon/heroes-sdk';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';

export interface ShowcaseRelationView {
  id: string;
  sourceHeroId: string;
  targetHeroId: string;
  otherHeroId: string;
  otherHeroName: string;
  otherHeroAvatarIcon: string;
  otherHeroAvatarImageUrl: string | null;
  relationType: HeroRelationType;
  direction: 'outgoing' | 'incoming';
  note: string | null;
}

const RELATION_META: Record<HeroRelationType, { label: string; badgeClass: string }> = {
  ALLY: {
    label: 'Союзник',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30',
  },
  RIVAL: {
    label: 'Соперник',
    badgeClass: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30',
  },
  MENTOR: {
    label: 'Наставник',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border-indigo-500/30',
  },
  FOLLOW: {
    label: 'Подписка',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border-cyan-500/30',
  },
};

@Component({
  selector: 'app-character-relations-panel',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-relations-panel.component.html',
})
export class CharacterRelationsPanelComponent {
  readonly actorId = input.required<string>();
  readonly actorName = input.required<string>();
  readonly activeHeroId = input.required<string>();
  readonly relations = input.required<{
    outgoing: HeroRelationDto[];
    incoming: HeroRelationDto[];
    followersCount: number;
    followingCount: number;
  }>();
  readonly allHeroes = input<HeroCardProfileDto[]>([]);
  readonly submitting = input<boolean>(false);

  readonly addRelation = output<{ targetHeroId: string; relationType: HeroRelationType; note?: string }>();
  readonly removeRelation = output<{ sourceHeroId: string; targetHeroId: string; relationType: HeroRelationType }>();

  readonly selectedType = signal<'ALL' | HeroRelationType>('ALL');
  readonly composerOpen = signal<boolean>(false);
  draftTargetHeroId = '';
  draftType: HeroRelationType = 'ALLY';
  draftNote = '';

  readonly filterTabs: Array<{ id: 'ALL' | HeroRelationType; label: string }> = [
    { id: 'ALL', label: 'Все' },
    { id: 'ALLY', label: 'Союзники' },
    { id: 'RIVAL', label: 'Соперники' },
    { id: 'MENTOR', label: 'Наставники' },
    { id: 'FOLLOW', label: 'Подписки' },
  ];

  readonly availableTargets = computed(() =>
    this.allHeroes().filter((h) => h.id !== this.actorId()),
  );

  readonly allItems = computed<ShowcaseRelationView[]>(() => {
    const rels = this.relations();
    const out: ShowcaseRelationView[] = (rels.outgoing ?? []).map((r) => ({
      id: r.id,
      sourceHeroId: r.sourceHeroId,
      targetHeroId: r.targetHeroId,
      otherHeroId: r.targetHeroId,
      otherHeroName: r.targetHeroName || r.targetHeroId,
      otherHeroAvatarIcon: r.targetHeroAvatarIcon || 'person',
      otherHeroAvatarImageUrl: r.targetHeroAvatarImageUrl ?? null,
      relationType: r.relationType,
      direction: 'outgoing',
      note: r.note,
    }));
    const inc: ShowcaseRelationView[] = (rels.incoming ?? []).map((r) => ({
      id: r.id,
      sourceHeroId: r.sourceHeroId,
      targetHeroId: r.targetHeroId,
      otherHeroId: r.sourceHeroId,
      otherHeroName: r.sourceHeroName || r.sourceHeroId,
      otherHeroAvatarIcon: r.sourceHeroAvatarIcon || 'person',
      otherHeroAvatarImageUrl: r.sourceHeroAvatarImageUrl ?? null,
      relationType: r.relationType,
      direction: 'incoming',
      note: r.note,
    }));
    return [...out, ...inc];
  });

  readonly filteredItems = computed(() => {
    const filter = this.selectedType();
    const list = this.allItems();
    return filter === 'ALL' ? list : list.filter((item) => item.relationType === filter);
  });

  relationMeta(type: HeroRelationType) {
    return RELATION_META[type] ?? RELATION_META.FOLLOW;
  }

  canRemove(item: ShowcaseRelationView): boolean {
    return item.sourceHeroId === this.activeHeroId() || item.sourceHeroId === this.actorId();
  }

  submitRelation(): void {
    const targetHeroId = this.draftTargetHeroId.trim();
    if (!targetHeroId || this.submitting()) return;
    this.addRelation.emit({
      targetHeroId,
      relationType: this.draftType,
      note: this.draftNote.trim() || undefined,
    });
    this.draftTargetHeroId = '';
    this.draftNote = '';
    this.composerOpen.set(false);
  }
}
