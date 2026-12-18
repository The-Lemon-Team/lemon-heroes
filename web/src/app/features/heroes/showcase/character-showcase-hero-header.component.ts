import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODE_META,
  type CharacterShowcaseResponseDto,
  type HeroLevelSummaryDto,
} from '@lemon/heroes-sdk';
import { getAccentPillClasses, getHeroRankBadge } from '../../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';

@Component({
  selector: 'app-character-showcase-hero-header',
  standalone: true,
  imports: [NgTemplateOutlet, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-showcase-hero-header.component.html',
})
export class CharacterShowcaseHeroHeaderComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly briefWrapper = viewChild<ElementRef<HTMLElement>>('briefWrapper');

  readonly actor = input.required<CharacterShowcaseResponseDto['actor']>();
  readonly summaryPromptHint = input.required<string>();
  readonly followersCount = input.required<number>();
  readonly portfolioCount = input<number>(0);
  readonly cardsCount = input.required<number>();
  readonly assetsCount = input.required<number>();
  readonly isOwnHero = input.required<boolean>();
  readonly progression = input<HeroLevelSummaryDto | null>(null);

  readonly resolvedProgression = computed<HeroLevelSummaryDto | null>(
    () => this.progression() ?? this.actor().progression ?? null,
  );
  readonly heroLevel = computed<number>(() => this.resolvedProgression()?.level ?? this.actor().level ?? 1);
  readonly heroTotalXp = computed<number>(() => this.resolvedProgression()?.totalXp ?? this.actor().totalXp ?? 0);

  readonly hasRolesSummary = computed<boolean>(() => {
    const a = this.actor();
    return Boolean(
      a.specialization ||
        (a.secondarySpecializations?.length ?? 0) > 0 ||
        a.workMode ||
        a.engineeringRole?.trim() ||
        a.everydayRole?.trim(),
    );
  });

  readonly primarySpecBadgeClass = computed<string>(() => {
    const spec = this.actor().specialization;
    if (spec && this.specMeta[spec]) {
      return this.specMeta[spec].badgeClass;
    }
    return 'bg-surface-container-low text-on-surface-variant border-outline-variant/35';
  });

  readonly rolesSummaryLabel = computed<string>(() => {
    const a = this.actor();
    const spec = a.specialization;
    const secondary = (a.secondarySpecializations ?? []).filter((s) => s !== spec);
    if (spec && this.specMeta[spec]) {
      const base = `${this.specMeta[spec].emoji} ${this.specMeta[spec].shortLabel}`;
      return secondary.length > 0 ? `${base} +${secondary.length}` : base;
    }
    if (secondary.length > 0) {
      return `Роли: ${secondary.length}`;
    }
    if (a.workMode && this.workModeMeta[a.workMode]) {
      return `${this.workModeMeta[a.workMode].emoji} ${this.workModeMeta[a.workMode].label}`;
    }
    return 'Роли';
  });

  readonly rolesSummaryTooltip = computed<string>(() => {
    const a = this.actor();
    const parts: string[] = [];
    if (a.specialization && this.specMeta[a.specialization]) {
      parts.push(this.specMeta[a.specialization].label);
    }
    for (const sec of a.secondarySpecializations ?? []) {
      if (sec !== a.specialization && this.specMeta[sec]) {
        parts.push(this.specMeta[sec].shortLabel);
      }
    }
    if (a.workMode && this.workModeMeta[a.workMode]) {
      parts.push(this.workModeMeta[a.workMode].label);
    }
    return parts.length > 0 ? `Роли: ${parts.join(' · ')} (нажмите, чтобы перейти к секции)` : 'Перейти к секции ролей';
  });

  readonly previewAvatar = output<Event>();
  readonly avatarFileSelected = output<Event>();
  readonly cropAvatar = output<string>();
  readonly addRelation = output<'FOLLOW' | 'ALLY' | 'RIVAL'>();

  protected readonly getAccentPillClasses = getAccentPillClasses;
  protected readonly getHeroRankBadge = getHeroRankBadge;
  protected readonly specMeta = HERO_SPECIALIZATION_META;
  protected readonly workModeMeta = HERO_WORK_MODE_META;

  private readonly pinnedActorId = signal<string | null>(null);
  private readonly hoveredActorId = signal<string | null>(null);
  private openTimer: ReturnType<typeof setTimeout> | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isBriefTruncatable = computed(() => this.summaryPromptHint().length > 175);
  readonly briefPinned = computed(() => this.pinnedActorId() === this.actor().id);
  readonly briefHovered = computed(() => this.hoveredActorId() === this.actor().id);
  readonly briefExpanded = computed(() => this.briefPinned() || this.briefHovered());

  constructor() {
    this.destroyRef.onDestroy(() => this.clearTimers());
  }

  onBriefMouseEnter(): void {
    if (!this.isBriefTruncatable()) return;
    this.clearCloseTimer();
    if (this.briefExpanded() || this.openTimer !== null) return;
    const targetActorId = this.actor().id;
    this.openTimer = setTimeout(() => {
      this.openTimer = null;
      if (this.actor().id === targetActorId) {
        this.hoveredActorId.set(targetActorId);
      }
    }, 160);
  }

  onBriefMouseLeave(): void {
    this.clearOpenTimer();
    if (!this.briefHovered()) return;
    this.clearCloseTimer();
    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      this.hoveredActorId.set(null);
    }, 120);
  }

  toggleBriefPinned(): void {
    this.clearTimers();
    if (this.briefPinned()) {
      this.pinnedActorId.set(null);
      this.hoveredActorId.set(null);
      return;
    }
    this.pinnedActorId.set(this.actor().id);
    this.hoveredActorId.set(null);
  }

  closeBrief(): void {
    this.clearTimers();
    this.pinnedActorId.set(null);
    this.hoveredActorId.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.briefExpanded()) {
      this.closeBrief();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.briefPinned()) return;
    const hostEl = this.briefWrapper()?.nativeElement;
    const target = event.target as Node | null;
    if (hostEl && target && !hostEl.contains(target)) {
      this.closeBrief();
    }
  }

  private clearOpenTimer(): void {
    if (this.openTimer !== null) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
  }

  private clearCloseTimer(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearOpenTimer();
    this.clearCloseTimer();
  }
}
