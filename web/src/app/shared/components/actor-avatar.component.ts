import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, inject, signal } from '@angular/core';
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
  template: `
    <div
      class="avatar-box relative inline-flex items-center justify-center overflow-hidden select-none flex-shrink-0"
      [class]="containerClass"
    >
      @if (resolvedImageUrl; as imgUrl) {
        <img
          [src]="imgUrl"
          [alt]="avatar || 'avatar'"
          class="w-full h-full object-cover block pointer-events-none"
          loading="lazy"
          decoding="async"
          (error)="onImageError(imgUrl)"
        />
      } @else {
        <div class="w-full h-full" [innerHTML]="safeSvg"></div>
      }
    </div>
  `,
})
export class ActorAvatarComponent {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly failedSrc = signal<string | null>(null);
  private readonly registryVersion = signal(getRealHeroAvatarVersion());

  @Input() avatar = 'alexey';
  @Input() imageUrl?: string | null;
  @Input() containerClass = 'w-12 h-12 rounded-2xl shadow-xs';
  @Input() variant: HeroAvatarMediaVariant = 'thumb';

  constructor() {
    const unsubscribe = subscribeRealHeroAvatars(() => {
      this.registryVersion.set(getRealHeroAvatarVersion());
      this.cdr.markForCheck();
    });
    this.destroyRef.onDestroy(unsubscribe);
  }

  get resolvedImageUrl(): string | null {
    this.registryVersion();
    const candidate = resolveHeroAvatarImageUrl({
      imageUrl: this.imageUrl,
      avatar: this.avatar,
      variant: this.variant,
    });
    if (!candidate || candidate === this.failedSrc()) {
      return null;
    }
    return candidate;
  }

  onImageError(src: string): void {
    this.failedSrc.set(src);
  }

  get safeSvg(): SafeHtml {
    const key = this.avatar || 'alexey';
    const cached = SANITIZED_AVATAR_CACHE.get(key);
    if (cached) return cached;
    const svg = buildHeroAvatarSvgMarkup(key);
    const sanitized = this.sanitizer.bypassSecurityTrustHtml(svg);
    SANITIZED_AVATAR_CACHE.set(key, sanitized);
    return sanitized;
  }
}
