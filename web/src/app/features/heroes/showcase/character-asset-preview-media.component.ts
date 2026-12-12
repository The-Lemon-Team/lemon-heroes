import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CharacterShowcaseAsset } from '../../../core/models/showcase.models';
import {
  getShowcaseSlotLabel,
  isAudioMedia,
  isVideoMedia,
} from '../../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';

@Component({
  selector: 'app-character-asset-preview-media',
  standalone: true,
  imports: [ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-preview-media.component.html',
})
export class CharacterAssetPreviewMediaComponent {
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;

  readonly asset = input.required<CharacterShowcaseAsset>();
  readonly actorName = input<string>('Персонаж');
  readonly actorAvatar = input<string>('alexey');
  readonly actorAvatarUrl = input<string | null | undefined>(null);
  readonly isCurrentAvatar = input<boolean>(false);

  private readonly fullImgRef = viewChild<ElementRef<HTMLImageElement>>('fullImg');
  private readonly loadedUrl = signal<string | null>(null);
  private readonly failedUrl = signal<string | null>(null);

  readonly previewThumbnailUrl = computed<string | null>(() => {
    const current = this.asset();
    const thumb = current.thumbnailUrl?.trim();
    const full = current.url?.trim();
    return thumb && full && thumb !== full ? thumb : null;
  });

  readonly isImageAsset = computed<boolean>(() => {
    const current = this.asset();
    return Boolean(current.url && !this.isAudioMedia(current) && !this.isVideoMedia(current));
  });

  readonly isImageReady = computed<boolean>(() => {
    const url = this.asset().url?.trim();
    return Boolean(this.isImageAsset() && url && this.loadedUrl() === url);
  });

  readonly isImageFailed = computed<boolean>(() => {
    const url = this.asset().url?.trim();
    return Boolean(this.isImageAsset() && url && this.failedUrl() === url);
  });

  readonly isImageLoading = computed<boolean>(
    () => this.isImageAsset() && !this.isImageReady() && !this.isImageFailed(),
  );

  constructor() {
    effect(
      () => {
        const current = this.asset();
        const url = current.url?.trim();
        const imgEl = this.fullImgRef()?.nativeElement;
        if (!url || !this.isImageAsset() || !imgEl) return;
        if (imgEl.complete && imgEl.naturalWidth > 0 && imgEl.getAttribute('src') === url) {
          this.onImageLoad(url, imgEl);
        }
      },
      { allowSignalWrites: true },
    );
  }

  slotLabel(slot: CharacterShowcaseAsset['slot']): string {
    return getShowcaseSlotLabel(slot);
  }

  onImageLoad(src: string, imgEl?: HTMLImageElement): void {
    const clean = src.trim();
    if (!clean) return;
    const markReady = () => {
      if (this.asset().url?.trim() !== clean) return;
      this.loadedUrl.set(clean);
    };

    if (imgEl && typeof imgEl.decode === 'function') {
      void imgEl.decode().then(markReady, markReady);
      return;
    }
    markReady();
  }

  onImageError(src: string): void {
    const clean = src.trim();
    if (!clean || this.asset().url?.trim() !== clean) return;
    this.failedUrl.set(clean);
  }
}
