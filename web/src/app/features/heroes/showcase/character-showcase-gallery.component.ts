import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { SmoothImageDirective } from '../../../core/directives/smooth-image.directive';
import { CharacterShowcaseAsset, ShowcaseAssetSlot } from '../../../core/models/showcase.models';
import {
  getShowcaseSlotLabel,
  isAudioMedia,
  isImageMedia,
  isVideoMedia,
  SHOWCASE_SLOT_TABS,
} from '../../../core/utils/hero-ui.utils';

@Component({
  selector: 'app-character-showcase-gallery',
  standalone: true,
  imports: [SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-showcase-gallery.component.html',
  host: {
    '(document:click)': 'closeAssetMenu()',
    '(document:keydown.escape)': 'closeAssetMenu()',
  },
})
export class CharacterShowcaseGalleryComponent {
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;
  protected readonly isImageMedia = isImageMedia;
  readonly actorName = input.required<string>();
  readonly folderPath = input.required<string>();
  readonly assets = input.required<CharacterShowcaseAsset[]>();
  readonly selectedVector = input<string | null>(null);
  readonly deletingAssetId = input<string | null>(null);
  readonly currentAvatarUrl = input<string | null | undefined>(null);
  readonly settingAvatarUrl = input<string | null>(null);

  readonly openUpload = output<void>();
  readonly previewAsset = output<CharacterShowcaseAsset>();
  readonly editAsset = output<CharacterShowcaseAsset>();
  readonly removeAsset = output<CharacterShowcaseAsset>();
  readonly setAsAvatar = output<CharacterShowcaseAsset>();
  readonly addToPortfolio = output<CharacterShowcaseAsset>();

  readonly activeSlot = signal<'ALL' | ShowcaseAssetSlot>('ALL');
  readonly openMenuAssetId = signal<string | null>(null);
  readonly slotTabs = SHOWCASE_SLOT_TABS;

  readonly heroBanner = computed(() => {
    const list = this.assets().filter((a) => isImageMedia(a));
    return list.find((a) => a.slot === 'HERO_BANNER') ?? null;
  });

  readonly filteredAssets = computed(() => {
    const slot = this.activeSlot();
    const vec = this.selectedVector();
    return this.assets().filter((asset) => {
      if (slot !== 'ALL' && asset.slot !== slot) return false;
      if (vec && asset.vectorTag !== vec && !asset.tags.includes(`vector:${vec}`)) {
        return false;
      }
      return true;
    });
  });

  slotLabel(slot: ShowcaseAssetSlot): string {
    return getShowcaseSlotLabel(slot);
  }

  isImageAsset(asset: CharacterShowcaseAsset): boolean {
    return isImageMedia(asset);
  }

  isCurrentAvatar(asset: CharacterShowcaseAsset): boolean {
    const current = this.currentAvatarUrl()?.trim();
    if (!current) return false;
    if (current === asset.url.trim() || (asset.thumbnailUrl && current === asset.thumbnailUrl.trim())) {
      return true;
    }
    return Boolean(asset.mediaAssetId && current.includes(`/api/media/${asset.mediaAssetId}/`));
  }

  isSettingAvatar(asset: CharacterShowcaseAsset): boolean {
    const pending = this.settingAvatarUrl()?.trim();
    return Boolean(pending && pending === asset.url.trim());
  }

  toggleAssetMenu(assetId: string, event: Event): void {
    event.stopPropagation();
    this.openMenuAssetId.update((current) => (current === assetId ? null : assetId));
  }

  closeAssetMenu(): void {
    this.openMenuAssetId.set(null);
  }

  onMenuPreview(asset: CharacterShowcaseAsset): void {
    this.closeAssetMenu();
    this.previewAsset.emit(asset);
  }

  onMenuAddToPortfolio(asset: CharacterShowcaseAsset): void {
    this.closeAssetMenu();
    this.addToPortfolio.emit(asset);
  }

  onMenuRemove(asset: CharacterShowcaseAsset): void {
    this.closeAssetMenu();
    this.removeAsset.emit(asset);
  }

  getSlotTabClasses(tabId: 'ALL' | ShowcaseAssetSlot): string {
    const base =
      'px-3 py-1.5 min-h-[32px] box-border rounded-xl border font-label-ui text-xs font-semibold leading-none transition-colors duration-150 inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40';
    return this.activeSlot() === tabId
      ? `${base} bg-primary text-on-primary border-primary shadow-xs`
      : `${base} bg-surface-container-low text-on-surface-variant hover:text-on-surface border-outline-variant/30`;
  }
}

