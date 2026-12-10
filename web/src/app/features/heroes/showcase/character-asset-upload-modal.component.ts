import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import {
  CreateShowcaseAssetRequest,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
} from '../../../core/models/showcase.models';
import { isAudioMedia, isImageMedia } from '../../../core/utils/hero-ui.utils';

export interface QueuedUploadItem {
  id: string;
  filename: string;
  mimeType: string;
  sizeLabel: string;
  title: string;
  previewUrl: string;
  file?: File;
  url?: string;
  isImage: boolean;
  isAudio: boolean;
}

@Component({
  selector: 'app-character-asset-upload-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-upload-modal.component.html',
})
export class CharacterAssetUploadModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly actorName = input.required<string>();
  readonly submitting = input<boolean>(false);
  readonly uploadProgress = input<{ done: number; total: number } | null>(null);

  readonly close = output<void>();
  readonly submitAssets = output<CreateShowcaseAssetRequest[]>();

  slot: ShowcaseAssetSlot = 'ATTENTION_HOOK';
  intent: ShowcaseAssetIntent = 'showcase';
  vectorTag = '';
  caption = '';
  prompt = '';
  urlDraft = '';
  isFeatured = true;

  readonly isDragging = signal<boolean>(false);
  readonly queuedItems = signal<QueuedUploadItem[]>([]);

  readonly canSubmit = computed(() => {
    if (this.submitting()) return false;
    return this.queuedItems().length > 0 || Boolean(this.urlDraft.trim());
  });

  readonly totalToUpload = computed(() => {
    const queued = this.queuedItems().length;
    return this.urlDraft.trim() ? queued + 1 : queued;
  });

  readonly uploadPercent = computed(() => {
    const prog = this.uploadProgress();
    if (!prog || prog.total <= 0) return 0;
    return Math.min(100, Math.max(8, Math.round((prog.done / prog.total) * 100)));
  });

  private wasOpen = false;

  constructor() {
    effect(
      () => {
        const open = this.isOpen();
        if (this.wasOpen && !open) {
          this.resetForm();
        }
        this.wasOpen = open;
      },
      { allowSignalWrites: true },
    );
  }

  onFilesSelected(event: Event): void {
    if (this.submitting()) return;
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files ? Array.from(inputEl.files) : [];
    if (files.length > 0) {
      void this.enqueueFiles(files);
    }
    inputEl.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.submitting()) return;
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    if (this.submitting()) return;
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : [];
    if (files.length > 0) {
      void this.enqueueFiles(files);
    }
  }

  addUrlToQueue(): void {
    if (this.submitting()) return;
    const cleanUrl = this.urlDraft.trim();
    if (!cleanUrl) return;
    const guessedName = cleanUrl.split('/').pop()?.split('?')[0] || 'linked-media';
    const isAudio = isAudioMedia({ url: cleanUrl, filename: guessedName });
    const isImage = !isAudio && isImageMedia({ url: cleanUrl, filename: guessedName });
    const item: QueuedUploadItem = {
      id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: guessedName,
      mimeType: isAudio ? 'audio/mpeg' : 'image/png',
      sizeLabel: 'URL',
      title: guessedName.replace(/\.[^.]+$/, ''),
      previewUrl: cleanUrl,
      url: cleanUrl,
      isImage,
      isAudio,
    };
    this.queuedItems.update((list) => [...list, item]);
    this.urlDraft = '';
  }

  removeQueuedItem(id: string): void {
    if (this.submitting()) return;
    const target = this.queuedItems().find((item) => item.id === id);
    if (target?.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl);
    }
    this.queuedItems.update((list) => list.filter((item) => item.id !== id));
  }

  clearQueue(): void {
    if (this.submitting()) return;
    this.revokeBlobPreviews(this.queuedItems());
    this.queuedItems.set([]);
  }

  updateItemTitle(id: string, title: string): void {
    if (this.submitting()) return;
    this.queuedItems.update((list) =>
      list.map((item) => (item.id === id ? { ...item, title } : item)),
    );
  }

  onSubmit(): void {
    if (!this.canSubmit()) return;
    const items = [...this.queuedItems()];
    if (this.urlDraft.trim()) {
      const cleanUrl = this.urlDraft.trim();
      const guessedName = cleanUrl.split('/').pop()?.split('?')[0] || 'linked-media';
      const isAudio = isAudioMedia({ url: cleanUrl, filename: guessedName });
      const isImage = !isAudio && isImageMedia({ url: cleanUrl, filename: guessedName });
      items.push({
        id: `url-inline-${Date.now()}`,
        filename: guessedName,
        mimeType: isAudio ? 'audio/mpeg' : 'image/png',
        sizeLabel: 'URL',
        title: guessedName.replace(/\.[^.]+$/, ''),
        previewUrl: cleanUrl,
        url: cleanUrl,
        isImage,
        isAudio,
      });
    }

    const payloads: CreateShowcaseAssetRequest[] = items.map((item) => ({
      slot: this.slot,
      intent: this.intent,
      vectorTag: this.vectorTag.trim() || undefined,
      title: item.title.trim() || item.filename,
      caption: this.caption.trim() || undefined,
      prompt: this.prompt.trim() || undefined,
      filename: item.filename,
      mimeType: item.file ? item.mimeType : undefined,
      file: item.file,
      url: item.url,
      isFeatured: this.isFeatured,
    }));

    this.submitAssets.emit(payloads);
  }

  onDismiss(): void {
    if (this.submitting()) return;
    this.resetForm();
    this.close.emit();
  }

  private async enqueueFiles(files: File[]): Promise<void> {
    const loaded = files.map((file) => this.createQueueItemFromFile(file));
    this.queuedItems.update((list) => [...list, ...loaded]);
  }

  private createQueueItemFromFile(file: File): QueuedUploadItem {
    const isAudio = isAudioMedia({ mimeType: file.type, filename: file.name });
    const isImage = !isAudio && isImageMedia({ mimeType: file.type, filename: file.name });
    const previewUrl = isImage || isAudio ? URL.createObjectURL(file) : '';
    return {
      id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      filename: file.name,
      mimeType: file.type || (isAudio ? 'audio/mpeg' : 'image/png'),
      sizeLabel: this.formatBytes(file.size),
      title: file.name.replace(/\.[^.]+$/, ''),
      previewUrl,
      file,
      isImage,
      isAudio,
    };
  }

  private revokeBlobPreviews(items: QueuedUploadItem[]): void {
    for (const item of items) {
      if (item.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  private resetForm(): void {
    this.revokeBlobPreviews(this.queuedItems());
    this.slot = 'ATTENTION_HOOK';
    this.intent = 'showcase';
    this.vectorTag = '';
    this.caption = '';
    this.prompt = '';
    this.urlDraft = '';
    this.isFeatured = true;
    this.isDragging.set(false);
    this.queuedItems.set([]);
  }
}

