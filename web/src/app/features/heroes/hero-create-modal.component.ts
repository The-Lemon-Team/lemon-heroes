import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ArenaAccentColor, ArenaActorCategory, ArenaTower } from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';

export interface CreateHeroFormPayload {
  name: string;
  handle?: string;
  title: string;
  category: ArenaActorCategory;
  tower?: ArenaTower;
  accentColor: ArenaAccentColor;
  avatarIcon: string;
  quote: string;
  paradoxPhilosophy: string;
  favoriteDesire: string;
  era?: string;
}

@Component({
  selector: 'app-hero-create-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-create-modal.component.html',
})
export class HeroCreateModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly saving = input<boolean>(false);

  readonly close = output<void>();
  readonly createHero = output<CreateHeroFormPayload>();

  readonly errorMsg = signal<string | null>(null);

  name = '';
  handle = '';
  title = '';
  category: ArenaActorCategory = 'CYBER';
  tower: '' | ArenaTower = 'AIR';
  accentColor: ArenaAccentColor = 'violet';
  avatarIcon = 'alisa';
  quote = '';
  paradoxPhilosophy = '';
  favoriteDesire = '';
  era = '';

  constructor() {
    effect(
      () => {
        if (!this.isOpen()) {
          this.resetForm();
        }
      },
      { allowSignalWrites: true },
    );
  }

  onDismiss(): void {
    this.resetForm();
    this.close.emit();
  }

  submit(): void {
    if (!this.name.trim()) {
      this.errorMsg.set('Укажите имя героя.');
      return;
    }
    this.createHero.emit({
      name: this.name.trim(),
      handle: this.handle.trim() || undefined,
      title: this.title.trim() || 'Резидент Lemon Heroes',
      category: this.category,
      tower: this.tower || undefined,
      accentColor: this.accentColor,
      avatarIcon: this.avatarIcon || 'alisa',
      quote: this.quote.trim() || `${this.name.trim()} выходит на связь!`,
      paradoxPhilosophy: this.paradoxPhilosophy.trim() || 'Баланс стиля, смысла и живого кода.',
      favoriteDesire: this.favoriteDesire.trim() || 'Развивать коллекцию карточек и ленту',
      era: this.era.trim() || undefined,
    });
  }

  private resetForm(): void {
    this.name = '';
    this.handle = '';
    this.title = '';
    this.category = 'CYBER';
    this.tower = 'AIR';
    this.accentColor = 'violet';
    this.avatarIcon = 'alisa';
    this.quote = '';
    this.paradoxPhilosophy = '';
    this.favoriteDesire = '';
    this.era = '';
    this.errorMsg.set(null);
  }
}
