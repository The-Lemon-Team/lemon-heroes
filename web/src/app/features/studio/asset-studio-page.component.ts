import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { ShowcaseAssetIntent, ShowcaseAssetSlot, StudioPromptEntryDto } from '@lemon/heroes-sdk';
import type { CharacterShowcaseAsset, UpdateShowcaseAssetRequest } from '../../core/models/showcase.models';
import { CharacterShowcaseService } from '../../core/services/character-showcase.service';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { isAudioMedia } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { CharacterAssetPreviewModalComponent } from '../heroes/showcase/character-asset-preview-modal.component';

@Component({
  selector: 'app-asset-studio-page',
  standalone: true,
  imports: [FormsModule, RouterLink, ActorAvatarComponent, CharacterAssetPreviewModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './asset-studio-page.component.html',
})
export class AssetStudioPageComponent implements OnInit {
  protected readonly heroesApi = inject(HeroesApiService);
  private readonly showcaseService = inject(CharacterShowcaseService);
  protected readonly isAudioMedia = isAudioMedia;

  readonly uploading = signal<boolean>(false);
  readonly loadingPrompts = signal<boolean>(false);
  readonly statusMsg = signal<string | null>(null);
  readonly prompts = signal<StudioPromptEntryDto[]>([]);
  readonly copiedPromptId = signal<string | null>(null);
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
  promptFeaturedOnly = false;
  promptSearch = '';

  ngOnInit(): void {
    void this.heroesApi.loadHeroes();
    void this.loadPrompts();
  }

  async loadPrompts(): Promise<void> {
    this.loadingPrompts.set(true);
    try {
      const list = await this.heroesApi.listStudioPrompts({
        heroId: this.promptFilterHeroId,
        featuredOnly: this.promptFeaturedOnly,
        search: this.promptSearch,
      });
      this.prompts.set(list);
    } catch {
      this.prompts.set([]);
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
      await this.loadPrompts();
    } finally {
      this.uploading.set(false);
    }
  }

  async copyPrompt(entry: StudioPromptEntryDto): Promise<void> {
    try {
      await navigator.clipboard?.writeText(entry.prompt);
      this.copiedPromptId.set(entry.id);
      setTimeout(() => {
        if (this.copiedPromptId() === entry.id) {
          this.copiedPromptId.set(null);
        }
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  usePromptInUploader(entry: StudioPromptEntryDto): void {
    this.selectedHeroId = entry.heroId;
    this.prompt = entry.prompt;
    this.title = entry.title;
  }

  openPreview(entry: StudioPromptEntryDto): void {
    if (!entry.resultUrl) return;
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
      url: entry.resultUrl,
      thumbnailUrl: entry.resultThumbnailUrl || entry.resultUrl,
      filename: null,
      mimeType: entry.resultMimeType || 'image/png',
      sourceAssetId: null,
      style: entry.style ?? null,
      prompt: entry.prompt,
      tags: [],
      visibility: 'PUBLIC',
      isFeatured: entry.isFeatured,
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
