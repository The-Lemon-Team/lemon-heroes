import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import {
  CharacterShowcaseAsset,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
  UpdateShowcaseAssetRequest,
} from '../../../core/models/showcase.models';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';
import { CharacterAssetPreviewMediaComponent } from './character-asset-preview-media.component';
import {
  getShowcaseSlotLabel,
  isImageMedia,
} from '../../../core/utils/hero-ui.utils';

/**
 * Expanded card-view modal for showcase assets styled after the timeline board
 * message inspect modal. Shows full-resolution preview, descriptions, tags,
 * inline pencil editing, and asset actions (avatar, delete, copy URL).
 */
@Component({
  selector: 'app-character-asset-preview-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective, ActorAvatarComponent, CharacterAssetPreviewMediaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-preview-modal.component.html',
})
export class CharacterAssetPreviewModalComponent {
  protected readonly isImageMedia = isImageMedia;
  readonly asset = input<CharacterShowcaseAsset | null>(null);
  readonly actorName = input<string>('Персонаж');
  readonly actorAvatar = input<string>('alexey');
  readonly actorAvatarUrl = input<string | null | undefined>(null);
  readonly saving = input<boolean>(false);
  readonly settingAvatar = input<boolean>(false);
  readonly readOnly = input<boolean>(false);

  readonly close = output<void>();
  readonly saveEdit = output<{ assetId: string; payload: UpdateShowcaseAssetRequest }>();
  readonly setAsAvatar = output<CharacterShowcaseAsset>();
  readonly removeAsset = output<CharacterShowcaseAsset>();

  readonly isEditing = signal<boolean>(false);
  readonly copiedUrl = signal<boolean>(false);
  readonly copiedPrompt = signal<boolean>(false);

  editTitle = '';
  editCaption = '';
  editPrompt = '';
  editSlot: ShowcaseAssetSlot = 'GALLERY';
  editIntent: ShowcaseAssetIntent = 'showcase';
  editVectorTag = '';

  readonly extraTags = computed(() => {
    const current = this.asset();
    if (!current?.tags?.length) return [];
    return current.tags.filter(
      (tag) =>
        !tag.startsWith('slot:') &&
        !tag.startsWith('intent:') &&
        !tag.startsWith('vector:'),
    );
  });

  private wasSaving = false;
  private copyTimerId: ReturnType<typeof setTimeout> | null = null;
  private copyPromptTimerId: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(
      () => {
        const current = this.asset();
        const nowSaving = this.saving();

        if (!current) {
          this.isEditing.set(false);
          this.copiedUrl.set(false);
          this.copiedPrompt.set(false);
          this.wasSaving = false;
          return;
        }

        if (this.wasSaving && !nowSaving) {
          this.isEditing.set(false);
        }
        this.wasSaving = nowSaving;

        if (!this.isEditing()) {
          this.syncDrafts(current);
        }
      },
      { allowSignalWrites: true },
    );
  }

  slotLabel(slot: ShowcaseAssetSlot): string {
    return getShowcaseSlotLabel(slot);
  }

  isImageAsset(asset: CharacterShowcaseAsset): boolean {
    return isImageMedia(asset);
  }

  isCurrentAvatar(asset: CharacterShowcaseAsset): boolean {
    const current = this.actorAvatarUrl()?.trim();
    if (!current || !asset.url) return false;
    if (current === asset.url.trim() || (asset.thumbnailUrl && current === asset.thumbnailUrl.trim())) {
      return true;
    }
    return Boolean(asset.mediaAssetId && current.includes(`/api/media/${asset.mediaAssetId}/`));
  }

  canEditAsset(asset: CharacterShowcaseAsset): boolean {
    return !this.readOnly() && asset.source !== 'SEED';
  }

  startEdit(): void {
    const current = this.asset();
    if (!current || !this.canEditAsset(current) || this.saving()) return;
    this.syncDrafts(current);
    this.isEditing.set(true);
  }

  cancelEdit(): void {
    if (this.saving()) return;
    const current = this.asset();
    if (current) this.syncDrafts(current);
    this.isEditing.set(false);
  }

  submitEdit(): void {
    const current = this.asset();
    if (!current || this.saving()) return;

    this.saveEdit.emit({
      assetId: current.id,
      payload: {
        title: this.editTitle.trim() || null,
        caption: this.editCaption.trim() || null,
        prompt: this.editPrompt.trim() || null,
        slot: this.editSlot,
        intent: this.editIntent,
        vectorTag: this.editVectorTag.trim() || null,
      },
    });
  }

  onDismiss(): void {
    if (this.saving()) return;
    this.isEditing.set(false);
    this.close.emit();
  }

  copyAssetUrl(url: string): void {
    if (!url) return;
    void navigator.clipboard?.writeText(url);
    this.copiedUrl.set(true);
    if (this.copyTimerId !== null) clearTimeout(this.copyTimerId);
    this.copyTimerId = setTimeout(() => {
      this.copiedUrl.set(false);
      this.copyTimerId = null;
    }, 1800);
  }

  copyPrompt(prompt: string | null | undefined): void {
    const text = prompt?.trim();
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    this.copiedPrompt.set(true);
    if (this.copyPromptTimerId !== null) clearTimeout(this.copyPromptTimerId);
    this.copyPromptTimerId = setTimeout(() => {
      this.copiedPrompt.set(false);
      this.copyPromptTimerId = null;
    }, 1800);
  }

  private syncDrafts(current: CharacterShowcaseAsset): void {
    this.editTitle = current.title ?? '';
    this.editCaption = current.caption ?? '';
    this.editPrompt = current.prompt ?? '';
    this.editSlot = current.slot;
    this.editIntent = current.intent;
    this.editVectorTag = current.vectorTag ?? '';
  }
}

