import { ChangeDetectionStrategy, Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ShowcaseAssetIntent, ShowcaseAssetSlot, StudioPromptEntryDto } from '@lemon/heroes-sdk';
import type { CharacterShowcaseAsset, UpdateShowcaseAssetRequest } from '../../core/models/showcase.models';
import { IntentionalScrollDirective } from '../../core/directives/intentional-scroll.directive';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { isAudioMedia } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { PaginationControlsComponent } from '../../shared/components/pagination-controls.component';
import { CharacterAssetPreviewModalComponent } from '../heroes/showcase/character-asset-preview-modal.component';

@Component({
  selector: 'app-asset-studio-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ActorAvatarComponent,
    CharacterAssetPreviewModalComponent,
    IntentionalScrollDirective,
    SmoothImageDirective,
    PaginationControlsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './asset-studio-page.component.html',
})
export class AssetStudioPageComponent implements OnInit {
  protected readonly heroesApi = inject(HeroesApiService);
  private readonly showcaseService = inject(CharacterShowcaseService);
  protected readonly isAudioMedia = isAudioMedia;

  private readonly promptsSectionRef = viewChild<ElementRef<HTMLElement>>('promptsSection');

  readonly uploading = signal<boolean>(false);
  readonly loadingPrompts = signal<boolean>(false);
  readonly statusMsg = signal<string | null>(null);
  readonly prompts = signal<StudioPromptEntryDto[]>([]);
  readonly totalPrompts = signal<number>(0);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(12);
  readonly previewEntry = signal<StudioPromptEntryDto | null>(null);
  readonly previewAsset = signal<CharacterShowcaseAsset | null>(null);
  readonly savingPreview = signal<boolean>(false);

  selectedHeroId = 'actor-alisa';
  selectedSlot: ShowcaseAssetSlot = 'GALLERY';
  selectedIntent: ShowcaseAssetIntent = 'showcase';
  vectorTag = '';
  title = '';
  prompt = '';
  selectedFiles: File[] = [];

  promptFilterHeroId = 'all';
  promptSearch = '';

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    void this.loadPrompts(1);
  }

  onFilterChange(): void {
    void this.loadPrompts(1);
  }

  goToPage(page: number): void {
    void this.loadPrompts(page);
    this.promptsSectionRef()?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onPageSizeChange(nextSize: number): void {
    this.pageSize.set(nextSize);
    void this.loadPrompts(1);
  }

  async loadPrompts(targetPage = this.currentPage()): Promise<void> {
    const safePage = Math.max(1, Math.floor(targetPage));
    const size = this.pageSize();
    this.loadingPrompts.set(true);
    try {
      const page = await this.heroesApi.listStudioPromptsPage({
        heroId: this.promptFilterHeroId,
        search: this.promptSearch,
        limit: size,
        offset: (safePage - 1) * size,
      });
      if (page.total > 0 && page.items.length === 0 && safePage > 1) {
        const lastPage = Math.max(1, Math.ceil(page.total / size));
        const fallback = await this.heroesApi.listStudioPromptsPage({
          heroId: this.promptFilterHeroId,
          search: this.promptSearch,
          limit: size,
          offset: (lastPage - 1) * size,
        });
        this.prompts.set(fallback.items);
        this.totalPrompts.set(fallback.total);
        this.currentPage.set(lastPage);
        return;
      }
      this.prompts.set(page.items);
      this.totalPrompts.set(page.total);
      this.currentPage.set(safePage);
    } catch {
      this.prompts.set([]);
      this.totalPrompts.set(0);
    } finally {
      this.loadingPrompts.set(false);
    }
  }

  onFilesPicked(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const picked = Array.from(inputEl.files ?? []);
    if (picked.length > 0) {
      this.selectedFiles = [...this.selectedFiles, ...picked];
    }
    inputEl.value = '';
  }

  removePickedFile(index: number): void {
    this.selectedFiles = this.selectedFiles.filter((_, idx) => idx !== index);
  }

  async uploadBatch(): Promise<void> {
    if (this.selectedFiles.length === 0) return;
    this.uploading.set(true);
    this.statusMsg.set(null);
    try {
      const payloads = this.selectedFiles.map((file) => ({
        file,
        filename: file.name,
        mimeType: file.type || undefined,
        slot: this.selectedSlot,
        intent: this.selectedIntent,
        vectorTag: this.vectorTag.trim() || undefined,
        title: this.title.trim() || file.name.replace(/\.[^.]+$/, ''),
        prompt: this.prompt.trim() || undefined,
      }));
      const uploaded = await this.showcaseService.addAssetsBatch(this.selectedHeroId, payloads);
      this.statusMsg.set(
        `Загружено ассетов: ${uploaded.length} в витрину ${this.selectedHeroId} (и анонсировано в ленту).`,
      );
      this.selectedFiles = [];
      this.title = '';
      this.prompt = '';
      await this.loadPrompts(1);
    } finally {
      this.uploading.set(false);
    }
  }

  onCardClick(entry: StudioPromptEntryDto): void {
    const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
    if (selectedText) return;
    this.openPreview(entry);
  }

  openPreview(entry: StudioPromptEntryDto): void {
    const isShowcase = entry.source === 'SHOWCASE_ASSET' && entry.id.startsWith('prompt-asset-');
    const assetId = isShowcase ? entry.id.slice('prompt-asset-'.length) : entry.id;
    const validSlots = new Set<ShowcaseAssetSlot>([
      'HERO_BANNER',
      'ATTENTION_HOOK',
      'VECTOR_EXAMPLE',
      'DECISION_CARD',
      'GALLERY',
    ]);
    const slot: ShowcaseAssetSlot = validSlots.has(entry.slot as ShowcaseAssetSlot)
      ? (entry.slot as ShowcaseAssetSlot)
      : 'GALLERY';

    this.previewEntry.set(entry);
    this.previewAsset.set({
      id: assetId,
      actorId: entry.heroId,
      mediaAssetId: null,
      slot,
      intent: 'showcase',
      vectorTag: null,
      title: entry.title,
      caption: entry.style || null,
      url: entry.resultUrl || '',
      thumbnailUrl: entry.resultThumbnailUrl || entry.resultUrl || null,
      filename: null,
      mimeType: entry.resultMimeType || 'image/png',
      sourceAssetId: null,
      style: entry.style ?? null,
      prompt: entry.prompt,
      tags: [],
      visibility: 'PUBLIC',
      sortOrder: 0,
      usageCount: entry.usageCount,
      source: isShowcase ? 'SHOWCASE_DB' : 'SEED',
      createdAt: entry.createdAt,
    });
  }

  closePreview(): void {
    this.previewEntry.set(null);
    this.previewAsset.set(null);
  }

  async handleSavePreviewEdit(ev: { assetId: string; payload: UpdateShowcaseAssetRequest }): Promise<void> {
    const entry = this.previewEntry();
    if (!entry || entry.source !== 'SHOWCASE_ASSET') return;
    this.savingPreview.set(true);
    try {
      const updated = await this.showcaseService.updateAsset(entry.heroId, ev.assetId, ev.payload);
      this.previewAsset.set(updated);
      await this.loadPrompts();
    } finally {
      this.savingPreview.set(false);
    }
  }
}
