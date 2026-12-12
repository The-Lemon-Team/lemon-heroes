import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HeroPhraseKind } from '@lemon/heroes-sdk';
import type { HeroEditDraft } from './hero-edit.models';

@Component({
  selector: 'app-hero-edit-traits-section',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-edit-traits-section.component.html',
})
export class HeroEditTraitsSectionComponent {
  readonly draft = input.required<HeroEditDraft>();

  protected readonly phraseKinds: Array<{ id: HeroPhraseKind; label: string }> = [
    { id: 'paradox', label: 'Парадокс' },
    { id: 'quote', label: 'Цитата' },
    { id: 'support', label: 'Поддержка' },
    { id: 'counter', label: 'Возражение' },
  ];

  addPhrase(): void {
    const d = this.draft();
    d.phrases = [
      ...d.phrases,
      {
        id: `phrase-${Date.now()}-${d.phrases.length + 1}`,
        kind: 'paradox',
        text: '',
      },
    ];
  }

  removePhrase(index: number): void {
    const d = this.draft();
    d.phrases = d.phrases.filter((_, i) => i !== index);
  }
}
