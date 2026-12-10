import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import { CharacterShowcaseAsset } from '../../../core/models/showcase.models';

@Component({
  selector: 'app-character-asset-delete-modal',
  standalone: true,
  imports: [ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-asset-delete-modal.component.html',
})
export class CharacterAssetDeleteModalComponent {
  readonly asset = input<CharacterShowcaseAsset | null>(null);
  readonly deleting = input<boolean>(false);
  readonly isCurrentAvatar = input<boolean>(false);

  readonly close = output<void>();
  readonly confirm = output<CharacterShowcaseAsset>();

  onCancel(): void {
    if (this.deleting()) return;
    this.close.emit();
  }

  onConfirm(): void {
    const target = this.asset();
    if (!target || this.deleting()) return;
    this.confirm.emit(target);
  }
}

