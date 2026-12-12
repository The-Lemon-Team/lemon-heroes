import {
  Directive,
  ElementRef,
  HostBinding,
  HostListener,
  Renderer2,
  inject,
  OnInit,
} from '@angular/core';

/**
 * Prevents progressive top-to-bottom image scanline painting on slower links by
 * showing a subtle shimmer background until decode/load completes, then fading in.
 */
@Directive({
  selector: 'img[appSmoothImage]',
  standalone: true,
})
export class SmoothImageDirective implements OnInit {
  private readonly elRef = inject(ElementRef<HTMLImageElement>);
  private readonly renderer = inject(Renderer2);
  private ready = false;

  @HostBinding('attr.decoding') readonly decoding = 'async';

  @HostBinding('style.opacity')
  get opacity(): string {
    return this.ready ? '1' : '0';
  }

  @HostBinding('style.transition')
  readonly transition = 'opacity 200ms ease-out';

  ngOnInit(): void {
    const img = this.elRef.nativeElement;
    if (img.complete && img.naturalWidth > 0) {
      this.ready = true;
      return;
    }
    this.renderer.addClass(img.parentElement ?? img, 'lemon-media-shimmer');
  }

  @HostListener('load')
  onLoad(): void {
    const img = this.elRef.nativeElement;
    const finish = () => {
      this.ready = true;
      this.renderer.setStyle(img, 'opacity', '1');
      if (img.parentElement) {
        this.renderer.removeClass(img.parentElement, 'lemon-media-shimmer');
      }
      this.renderer.removeClass(img, 'lemon-media-shimmer');
    };

    if (typeof img.decode === 'function') {
      void img.decode().then(finish, finish);
      return;
    }
    finish();
  }

  @HostListener('error')
  onError(): void {
    const img = this.elRef.nativeElement;
    this.ready = true;
    this.renderer.setStyle(img, 'opacity', '1');
    if (img.parentElement) {
      this.renderer.removeClass(img.parentElement, 'lemon-media-shimmer');
    }
    this.renderer.removeClass(img, 'lemon-media-shimmer');
  }
}
