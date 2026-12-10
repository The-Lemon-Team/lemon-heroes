import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import {
  CharacterShowcaseAsset,
  ShowcaseAssetIntent,
  ShowcaseAssetSlot,
  UpdateShowcaseAssetRequest,
} from '../../../core/models/showcase.models';

@Component({
  selector: 'app-character-asset-edit-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-edit-modal.component.html',
})
export class CharacterAssetEditModalComponent {
  readonly asset = input<CharacterShowcaseAsset | null>(null);
  readonly saving = input<boolean>(false);

  readonly close = output<void>();
  readonly save = output<{ assetId: string; payload: UpdateShowcaseAssetRequest }>();

  slot: ShowcaseAssetSlot = 'GALLERY';
  intent: ShowcaseAssetIntent = 'showcase';
  vectorTag = '';
  title = '';
  caption = '';
  prompt = '';

  constructor() {
    effect(() => {
      const current = this.asset();
      if (!current) {
        this.resetForm();
        return;
      }
      this.slot = current.slot;
      this.intent = current.intent;
      this.vectorTag = current.vectorTag ?? '';
      this.title = current.title ?? '';
      this.caption = current.caption ?? '';
      this.prompt = current.prompt ?? '';
    });
  }

  onCancel(): void {
    if (this.saving()) return;
    this.resetForm();
    this.close.emit();
  }

  onSubmit(): void {
    const current = this.asset();
    if (!current || this.saving()) return;

    this.save.emit({
      assetId: current.id,
      payload: {
        slot: this.slot,
        intent: this.intent,
        vectorTag: this.vectorTag.trim() || null,
        title: this.title.trim() || null,
        caption: this.caption.trim() || null,
        prompt: this.prompt.trim() || null,
      },
    });
  }

  private resetForm(): void {
    this.slot = 'GALLERY';
    this.intent = 'showcase';
    this.vectorTag = '';
    this.title = '';
    this.caption = '';
    this.prompt = '';
  }
}

