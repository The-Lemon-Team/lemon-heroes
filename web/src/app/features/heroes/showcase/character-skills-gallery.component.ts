import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ActorSkill } from '../../../core/models/showcase.models';
import { CharacterSkillCardComponent } from './character-skill-card.component';

const SKILLS_PER_SLIDE = 6;

/** Horizontal 2x3 scroll-snap carousel for browsing hero skills. */
@Component({
  selector: 'app-character-skills-gallery',
  standalone: true,
  imports: [CharacterSkillCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-skills-gallery.component.html',
  styleUrl: './character-skills-gallery.component.css',
})
export class CharacterSkillsGalleryComponent {
  private readonly destroyRef = inject(DestroyRef);

  readonly actorName = input.required<string>();
  readonly skills = input<ActorSkill[]>([]);
  readonly selectedSkillId = input<string | null>(null);
  readonly portfolioCountBySkill = input<Record<string, number>>({});

  readonly selectSkill = output<ActorSkill>();
  readonly addWork = output<ActorSkill>();
  readonly editSkill = output<ActorSkill>();
  readonly removeSkill = output<string>();

  private readonly trackRef = viewChild<ElementRef<HTMLElement>>('skillsTrack');
  private readonly prevSlideBtnRef = viewChild<ElementRef<HTMLButtonElement>>('prevSlideBtn');
  private readonly nextSlideBtnRef = viewChild<ElementRef<HTMLButtonElement>>('nextSlideBtn');

  private readonly rawSlideIndex = signal<number>(0);
  private readonly rawStatusAnnouncement = signal<string>('');

  private pendingTargetIndex: number | null = null;
  private lastSettledIndex = 0;
  private scrollRafId: number | null = null;
  private scrollFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly hasScrollEndSupport =
    typeof window !== 'undefined' && 'onscrollend' in window;

  /** Groups skills into 2x3 slides (up to 6 cards per slide). */
  readonly skillSlides = computed<ActorSkill[][]>(() => {
    const list = this.skills();
    const slides: ActorSkill[][] = [];
    for (let i = 0; i < list.length; i += SKILLS_PER_SLIDE) {
      slides.push(list.slice(i, i + SKILLS_PER_SLIDE));
    }
    return slides;
  });

  readonly activeSlideIndex = computed(() => {
    const maxIndex = Math.max(0, this.skillSlides().length - 1);
    return Math.min(this.rawSlideIndex(), maxIndex);
  });

  readonly statusAnnouncement = computed(() =>
    this.skillSlides().length > 1 ? this.rawStatusAnnouncement() : '',
  );

  readonly canGoPrevious = computed(() => this.activeSlideIndex() > 0);
  readonly canGoNext = computed(() => this.activeSlideIndex() < this.skillSlides().length - 1);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.scrollRafId !== null) {
        cancelAnimationFrame(this.scrollRafId);
      }
      if (this.scrollFallbackTimer !== null) {
        clearTimeout(this.scrollFallbackTimer);
      }
    });
  }

  resetToStart(): void {
    this.pendingTargetIndex = null;
    this.lastSettledIndex = 0;
    this.rawSlideIndex.set(0);
    this.rawStatusAnnouncement.set('');
    const track = this.trackRef()?.nativeElement;
    if (track) {
      track.scrollTo({ left: 0, behavior: 'auto' });
    }
  }

  goToPreviousSlide(): void {
    this.goToSlide(this.activeSlideIndex() - 1, 'prev');
  }

  goToNextSlide(): void {
    this.goToSlide(this.activeSlideIndex() + 1, 'next');
  }

  goToSlide(index: number, trigger?: 'prev' | 'next'): void {
    const slides = this.skillSlides();
    if (slides.length <= 1) return;

    const target = Math.max(0, Math.min(slides.length - 1, index));
    if (target === this.activeSlideIndex() && this.pendingTargetIndex === null) return;

    this.pendingTargetIndex = target;
    this.rawSlideIndex.set(target);

    if (trigger === 'prev' && target === 0) {
      queueMicrotask(() => this.nextSlideBtnRef()?.nativeElement.focus());
    } else if (trigger === 'next' && target === slides.length - 1) {
      queueMicrotask(() => this.prevSlideBtnRef()?.nativeElement.focus());
    }

    const track = this.trackRef()?.nativeElement;
    const targetSlide = track?.children.item(target) as HTMLElement | null;
    if (!track || !targetSlide || track.clientWidth === 0) {
      this.commitSettledSlide(target);
      return;
    }

    const delta = targetSlide.offsetLeft - track.scrollLeft;
    if (Math.abs(delta) < 1) {
      this.commitSettledSlide(target);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: delta, behavior: reducedMotion ? 'auto' : 'smooth' });

    if (reducedMotion || !this.hasScrollEndSupport) {
      this.scheduleScrollSettleFallback();
    }
  }

  onTrackScroll(): void {
    if (!this.hasScrollEndSupport) {
      this.scheduleScrollSettleFallback();
    }
    if (this.pendingTargetIndex !== null || this.scrollRafId !== null) return;

    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null;
      const nearest = this.resolveNearestSlideIndex();
      if (nearest !== this.activeSlideIndex()) {
        this.rawSlideIndex.set(nearest);
      }
    });
  }

  onTrackScrollEnd(): void {
    this.settleScroll();
  }

  private scheduleScrollSettleFallback(): void {
    if (this.scrollFallbackTimer !== null) {
      clearTimeout(this.scrollFallbackTimer);
    }
    this.scrollFallbackTimer = setTimeout(() => {
      this.scrollFallbackTimer = null;
      this.settleScroll();
    }, 120);
  }

  private settleScroll(): void {
    const track = this.trackRef()?.nativeElement;
    const resolved =
      track && track.clientWidth > 0
        ? this.resolveNearestSlideIndex()
        : (this.pendingTargetIndex ?? this.activeSlideIndex());
    this.commitSettledSlide(resolved);
  }

  private commitSettledSlide(index: number): void {
    const total = this.skillSlides().length;
    const clamped = Math.max(0, Math.min(Math.max(0, total - 1), index));
    this.pendingTargetIndex = null;
    this.rawSlideIndex.set(clamped);
    if (total > 1 && clamped !== this.lastSettledIndex) {
      this.lastSettledIndex = clamped;
      this.rawStatusAnnouncement.set(`Слайд ${clamped + 1} из ${total}`);
    }
  }

  private resolveNearestSlideIndex(): number {
    const track = this.trackRef()?.nativeElement;
    if (!track || track.children.length === 0) return 0;

    const currentLeft = track.scrollLeft;
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < track.children.length; i++) {
      const child = track.children.item(i) as HTMLElement | null;
      if (!child) continue;
      const dist = Math.abs(child.offsetLeft - currentLeft);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestIndex = i;
      }
    }
    return bestIndex;
  }
}
