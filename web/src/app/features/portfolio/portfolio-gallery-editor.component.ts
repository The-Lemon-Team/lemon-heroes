import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
  CharacterShowcaseAssetDto,
  HeroPortfolioGalleryItemDto,
} from '@lemon/heroes-sdk';
import { getGallerySourceLabel } from './portfolio-card-theme.utils';

@Component({
  selector: 'app-portfolio-gallery-editor',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-gallery-editor.component.html',
})
export class PortfolioGalleryEditorComponent {
  readonly gallery = input<HeroPortfolioGalleryItemDto[]>([]);
  readonly heroAssets = input<CharacterShowcaseAssetDto[]>([]);
  readonly uploading = input<boolean>(false);
  readonly uploadError = input<string | null>(null);

  readonly galleryChange = output<HeroPortfolioGalleryItemDto[]>();
  readonly uploadFiles = output<File[]>();

  protected readonly getSourceLabel = getGallerySourceLabel;

  readonly selectedItemId = signal<string | null>(null);
  manualUrl = '';

  readonly imageAssets = computed(() =>
    this.heroAssets().filter(
      (a) => !a.mimeType?.startsWith('audio/') && !a.mimeType?.startsWith('video/'),
    ),
  );

  readonly selectedItem = computed<HeroPortfolioGalleryItemDto | null>(() => {
    const list = this.gallery();
    if (list.length === 0) return null;
    const id = this.selectedItemId();
    return list.find((g) => g.id === id) ?? list.find((g) => g.isMain) ?? list[0] ?? null;
  });

  isAssetInGallery(asset: CharacterShowcaseAssetDto): boolean {
    return this.gallery().some(
      (g) => g.showcaseAssetId === asset.id || g.url === asset.url,
    );
  }

  toggleShowcaseAsset(asset: CharacterShowcaseAssetDto): void {
    const current = this.gallery();
    const exists = current.find((g) => g.showcaseAssetId === asset.id || g.url === asset.url);
    if (exists) {
      this.removeItem(exists.id);
      return;
    }
    const nextItem: HeroPortfolioGalleryItemDto = {
      id: `asset-${asset.id}`,
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl || asset.url,
      mediaAssetId: asset.mediaAssetId ?? null,
      showcaseAssetId: asset.id,
      source: 'SHOWCASE_ASSET',
      title: asset.title || asset.filename || null,
      caption: asset.caption || null,
      isMain: current.length === 0,
    };
    this.selectedItemId.set(nextItem.id);
    this.emitNormalized([...current, nextItem]);
  }

  onFilesPicked(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = Array.from(inputEl.files ?? []);
    inputEl.value = '';
    if (files.length === 0) return;
    this.uploadFiles.emit(files);
  }

  addManualUrl(): void {
    const url = this.manualUrl.trim();
    if (!url) return;
    const current = this.gallery();
    if (current.some((g) => g.url === url)) {
      this.manualUrl = '';
      return;
    }
    const nextItem: HeroPortfolioGalleryItemDto = {
      id: `url-${Date.now().toString(36)}`,
      url,
      thumbnailUrl: url,
      mediaAssetId: null,
      showcaseAssetId: null,
      source: url.startsWith('/api/media/') ? 'MEDIA_HUB' : 'URL',
      title: null,
      caption: null,
      isMain: current.length === 0,
    };
    this.manualUrl = '';
    this.selectedItemId.set(nextItem.id);
    this.emitNormalized([...current, nextItem]);
  }

  setMain(id: string): void {
    const next = this.gallery().map((g) => ({ ...g, isMain: g.id === id }));
    this.emitNormalized(next);
  }

  moveItem(index: number, delta: -1 | 1): void {
    const list = [...this.gallery()];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(target, 0, moved);
    this.emitNormalized(list);
  }

  removeItem(id: string): void {
    const next = this.gallery().filter((g) => g.id !== id);
    if (this.selectedItemId() === id) {
      this.selectedItemId.set(next[0]?.id ?? null);
    }
    this.emitNormalized(next);
  }

  updateSelectedMeta(field: 'title' | 'caption', value: string): void {
    const active = this.selectedItem();
    if (!active) return;
    const next = this.gallery().map((g) =>
      g.id === active.id ? { ...g, [field]: value } : g,
    );
    this.galleryChange.emit(next);
  }

  private emitNormalized(list: HeroPortfolioGalleryItemDto[]): void {
    if (list.length === 0) {
      this.galleryChange.emit([]);
      return;
    }
    const mainIdx = list.findIndex((g) => g.isMain);
    const resolvedIdx = mainIdx >= 0 ? mainIdx : 0;
    this.galleryChange.emit(list.map((g, i) => ({ ...g, isMain: i === resolvedIdx })));
  }
}
