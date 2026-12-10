import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
}
