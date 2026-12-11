import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import {
  buildHeroAvatarSvgMarkup,
  getRealHeroAvatarVersion,
  HeroAvatarMediaVariant,
  registerRealHeroAvatar,
  resolveHeroAvatarImageUrl,
  subscribeRealHeroAvatars,
} from '@lemon/heroes-sdk';

export { registerRealHeroAvatar };

const SANITIZED_AVATAR_CACHE = new Map<string, SafeHtml>();

@Component({
  selector: 'app-actor-avatar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-shrink: 0;
      }
      .avatar-box {
        contain: layout style paint;
      }
    `,
  ],
  templateUrl: './actor-avatar.component.html',
})
export class ActorAvatarComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly failedSrc = signal<string | null>(null);
  private readonly loadedSrc = signal<string | null>(null);
  private readonly registryVersion = signal(getRealHeroAvatarVersion());

  readonly avatar = input<string>('alexey');
  readonly imageUrl = input<string | null | undefined>(undefined);
  readonly containerClass = input<string>('w-12 h-12 rounded-2xl shadow-xs');
  readonly variant = input<HeroAvatarMediaVariant>('thumb');
  readonly pending = input<boolean>(false);
  readonly loading = input<'eager' | 'lazy'>('lazy');
  readonly fetchPriority = input<'high' | 'low' | 'auto'>('auto');

  readonly resolvedImageUrl = computed<string | null>(() => {
    this.registryVersion();
    const candidate = resolveHeroAvatarImageUrl({
      imageUrl: this.imageUrl(),
      avatar: this.avatar(),
      variant: this.variant(),
    });
    if (!candidate || candidate === this.failedSrc()) {
      return null;
    }
    return candidate;
  });

  readonly isImageReady = computed<boolean>(() => {
    const url = this.resolvedImageUrl();
    return Boolean(url && this.loadedSrc() === url);
  });

  readonly safeSvg = computed<SafeHtml>(() => {
    const key = this.avatar() || 'alexey';
    const cached = SANITIZED_AVATAR_CACHE.get(key);
    if (cached) return cached;
    const svg = buildHeroAvatarSvgMarkup(key);
    const sanitized = this.sanitizer.bypassSecurityTrustHtml(svg);
    SANITIZED_AVATAR_CACHE.set(key, sanitized);
    return sanitized;
  });

  constructor() {
    const unsubscribe = subscribeRealHeroAvatars(() => {
      this.registryVersion.set(getRealHeroAvatarVersion());
      this.cdr.markForCheck();
    });
    this.destroyRef.onDestroy(unsubscribe);
  }

  onImageLoad(src: string, imgEl?: HTMLImageElement): void {
    const markReady = () => {
      if (this.resolvedImageUrl() !== src) return;
      this.loadedSrc.set(src);
      this.cdr.markForCheck();
    };

    if (imgEl && typeof imgEl.decode === 'function') {
      void imgEl.decode().then(markReady, markReady);
      return;
    }
    markReady();
  }

  onImageError(src: string): void {
    this.failedSrc.set(src);
    if (this.loadedSrc() === src) {
      this.loadedSrc.set(null);
    }
  }
}
