import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
  ArenaTower,
  HeroCardProfileDto,
  HeroCardRarity,
  HeroCardType,
  ShowcaseAssetIntent,
} from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';

export interface CreateCardFormPayload {
  heroId: string;
  title: string;
  subtitle?: string;
  description?: string;
  cardType: HeroCardType;
  rarity: HeroCardRarity;
  era?: string;
  intent: ShowcaseAssetIntent;
  tower?: ArenaTower;
  artworkUrl?: string;
  dataBase64?: string;
  filename?: string;
  mimeType?: string;
  prompt?: string;
  style?: string;
  isFeatured: boolean;
}

@Component({
  selector: 'app-card-create-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './card-create-modal.component.html',
})
export class CardCreateModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly heroes = input<HeroCardProfileDto[]>([]);
  readonly saving = input<boolean>(false);

  readonly close = output<void>();
  readonly createCard = output<CreateCardFormPayload>();

  readonly errorMsg = signal<string | null>(null);

  heroId = 'actor-alisa';
  title = '';
  subtitle = '';
  description = '';
  cardType: HeroCardType = 'SKIN';
  rarity: HeroCardRarity = 'RARE';
  era = '';
  intent: ShowcaseAssetIntent = 'showcase';
  tower: '' | ArenaTower = '';
  artworkUrl = '';
  prompt = '';
  style = '';
  isFeatured = false;
  private dataBase64 = '';
  private filename = '';
  private mimeType = '';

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

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.dataBase64 = String(reader.result || '');
      this.filename = file.name;
      this.mimeType = file.type || 'image/png';
    };
    reader.readAsDataURL(file);
  }

  onDismiss(): void {
    this.resetForm();
    this.close.emit();
  }

  submit(): void {
    if (!this.title.trim()) {
      this.errorMsg.set('Укажите название карточки.');
      return;
    }
    this.createCard.emit({
      heroId: this.heroId,
      title: this.title.trim(),
      subtitle: this.subtitle.trim() || undefined,
      description: this.description.trim() || undefined,
      cardType: this.cardType,
      rarity: this.rarity,
      era: this.era.trim() || undefined,
      intent: this.intent,
      tower: this.tower || undefined,
      artworkUrl: this.artworkUrl.trim() || undefined,
      dataBase64: this.dataBase64 || undefined,
      filename: this.filename || undefined,
      mimeType: this.mimeType || undefined,
      prompt: this.prompt.trim() || undefined,
      style: this.style.trim() || undefined,
      isFeatured: this.isFeatured,
    });
  }

  private resetForm(): void {
    this.title = '';
    this.subtitle = '';
    this.description = '';
    this.cardType = 'SKIN';
    this.rarity = 'RARE';
    this.era = '';
    this.intent = 'showcase';
    this.tower = '';
    this.artworkUrl = '';
    this.prompt = '';
    this.style = '';
    this.isFeatured = false;
    this.dataBase64 = '';
    this.filename = '';
    this.mimeType = '';
    this.errorMsg.set(null);
  }
}
