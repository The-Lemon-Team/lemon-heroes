import {
  Directive,
  ElementRef,
  HostBinding,
  HostListener,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Renderer2,
  inject,
} from '@angular/core';

/**
 * Prevents nested scroll containers (such as prompt cards in a feed) from
 * hijacking wheel scrolling while the user is scrolling the outer page.
 *
 * Inner vertical scrolling activates only after the pointer rests inside the
 * element without outer page scrolling for `appIntentionalScrollDwellMs`, or
 * immediately on click.
 */
@Directive({
  selector: '[appIntentionalScroll]',
  standalone: true,
})
export class IntentionalScrollDirective implements OnInit, OnDestroy {
  private readonly elRef = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly ngZone = inject(NgZone);

  @Input() appIntentionalScrollDwellMs = 350;

  private unlocked = false;
  private pointerInside = false;
  private touchOnlyDevice = false;
  private dwellTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly onDocumentScroll = (event: Event): void => {
    if (this.touchOnlyDevice) return;
    if (event.target === this.elRef.nativeElement) return;

    this.clearTimer();
    if (this.unlocked) {
      this.unlocked = false;
      this.applyScrollState();
    }
    if (this.pointerInside) {
      this.scheduleUnlock();
    }
  };

  @HostBinding('class.lemon-intentional-scroll')
  readonly hasScrollClass = true;

  ngOnInit(): void {
    this.touchOnlyDevice =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none)').matches;

    this.applyScrollState();

    if (!this.touchOnlyDevice && typeof document !== 'undefined') {
      this.ngZone.runOutsideAngular(() => {
        document.addEventListener('scroll', this.onDocumentScroll, {
          capture: true,
          passive: true,
        });
      });
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
    if (typeof document !== 'undefined') {
      document.removeEventListener('scroll', this.onDocumentScroll, { capture: true });
    }
  }

  @HostListener('pointerenter', ['$event'])
  onPointerEnter(event: PointerEvent): void {
    if (this.touchOnlyDevice || event.pointerType === 'touch') return;
    this.pointerInside = true;
    this.scheduleUnlock();
  }

  @HostListener('pointerleave')
  onPointerLeave(): void {
    this.pointerInside = false;
    this.clearTimer();
    if (this.unlocked) {
      this.unlocked = false;
      this.applyScrollState();
    }
  }

  @HostListener('click')
  onClick(): void {
    this.clearTimer();
    if (!this.unlocked) {
      this.unlocked = true;
      this.applyScrollState();
    }
  }

  private scheduleUnlock(): void {
    this.clearTimer();
    const delay = Math.max(0, this.appIntentionalScrollDwellMs);
    this.dwellTimer = setTimeout(() => {
      this.dwellTimer = null;
      if (this.pointerInside && !this.unlocked) {
        this.unlocked = true;
        this.applyScrollState();
      }
    }, delay);
  }

  private clearTimer(): void {
    if (this.dwellTimer !== null) {
      clearTimeout(this.dwellTimer);
      this.dwellTimer = null;
    }
  }

  private applyScrollState(): void {
    const el = this.elRef.nativeElement;
    const isUnlocked = this.touchOnlyDevice || this.unlocked;
    this.renderer.setStyle(el, 'overflow-y', isUnlocked ? 'auto' : 'hidden');
    this.renderer.setAttribute(el, 'data-scroll-unlocked', isUnlocked ? 'true' : 'false');
  }
}
