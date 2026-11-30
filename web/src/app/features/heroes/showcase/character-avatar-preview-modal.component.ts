import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ModalOverlayDirective } from '../../../core/directives/modal-overlay.directive';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';

/**
 * Full-size lightbox modal for previewing a character's avatar.
 * Supports closing via Escape key, backdrop click outside, and header cross button.
 */
@Component({
  selector: 'app-character-avatar-preview-modal',
  standalone: true,
  imports: [ModalOverlayDirective, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-avatar-preview-modal.component.html',
})
export class CharacterAvatarPreviewModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly actorName = input<string>('Персонаж');
  readonly avatarIcon = input<string>('alexey');
  readonly imageUrl = input<string | null | undefined>(null);

  readonly close = output<void>();

  onClose(): void {
    this.close.emit();
  }
}

