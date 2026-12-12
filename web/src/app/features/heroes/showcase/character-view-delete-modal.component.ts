import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import { CharacterViewNote } from '../../../core/models/showcase.models';

/** Confirmation dialog for deleting a post or event note from the hero views stream. */
@Component({
  selector: 'app-character-view-delete-modal',
  standalone: true,
  imports: [ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-view-delete-modal.component.html',
})
export class CharacterViewDeleteModalComponent {
  readonly note = input<CharacterViewNote | null>(null);
  readonly deleting = input<boolean>(false);

  readonly close = output<void>();
  readonly confirm = output<CharacterViewNote>();

  onCancel(): void {
    if (this.deleting()) return;
    this.close.emit();
  }

  onConfirm(): void {
    const target = this.note();
    if (!target || this.deleting()) return;
    this.confirm.emit(target);
  }
}
