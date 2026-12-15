import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  HERO_SPECIALIZATIONS,
  HERO_SPECIALIZATION_META,
  HERO_WORK_MODES,
  HERO_WORK_MODE_META,
  type ArenaAccentColor,
  type ArenaActorCategory,
  type ArenaTower,
  type HeroSpecialization,
  type HeroWorkMode,
} from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';

export interface CreateHeroFormPayload {
  name: string;
  handle?: string;
  title: string;
  category: ArenaActorCategory;
  tower?: ArenaTower;
  specialization?: HeroSpecialization;
  secondarySpecializations?: HeroSpecialization[];
  workMode?: HeroWorkMode;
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

  readonly specializations = HERO_SPECIALIZATIONS;
  readonly specMeta = HERO_SPECIALIZATION_META;
  readonly workModes = HERO_WORK_MODES;
  readonly workModeMeta = HERO_WORK_MODE_META;

  name = '';
  handle = '';
  title = '';
  category: ArenaActorCategory = 'CYBER';
  tower: '' | ArenaTower = 'AIR';
  specialization: HeroSpecialization = 'DEVELOPER';
  secondarySpecializations: HeroSpecialization[] = [];
  workMode: HeroWorkMode = 'EXECUTOR';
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

  setPrimarySpecialization(spec: HeroSpecialization): void {
    this.specialization = spec;
    this.secondarySpecializations = this.secondarySpecializations.filter((item) => item !== spec);
  }

  isSecondarySpecialization(spec: HeroSpecialization): boolean {
    return this.secondarySpecializations.includes(spec);
  }

  toggleSecondarySpecialization(spec: HeroSpecialization): void {
    if (this.specialization === spec) return;
    this.secondarySpecializations = this.secondarySpecializations.includes(spec)
      ? this.secondarySpecializations.filter((item) => item !== spec)
      : [...this.secondarySpecializations, spec];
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
      specialization: this.specialization,
      secondarySpecializations: this.secondarySpecializations,
      workMode: this.workMode,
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
    this.specialization = 'DEVELOPER';
    this.secondarySpecializations = [];
    this.workMode = 'EXECUTOR';
    this.accentColor = 'violet';
    this.avatarIcon = 'alisa';
    this.quote = '';
    this.paradoxPhilosophy = '';
    this.favoriteDesire = '';
    this.era = '';
    this.errorMsg.set(null);
  }
}
