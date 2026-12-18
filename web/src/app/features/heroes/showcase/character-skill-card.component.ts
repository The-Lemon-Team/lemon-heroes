import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ActorSkill, ActorSkillLevel } from '../../../core/models/showcase.models';
import {
  normalizeSkillTags,
  SKILL_CATEGORY_META,
  SKILL_LEVEL_LABELS,
} from '../../../core/utils/hero-ui.utils';

/** Compact presentational card for a single hero portfolio skill. */
@Component({
  selector: 'app-character-skill-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-skill-card.component.html',
  styleUrl: './character-skill-card.component.css',
})
export class CharacterSkillCardComponent {
  readonly skill = input.required<ActorSkill>();
  readonly portfolioCount = input<number>(0);
  readonly selected = input<boolean>(false);

  readonly selectSkill = output<ActorSkill>();
  readonly addWork = output<ActorSkill>();
  readonly editSkill = output<ActorSkill>();
  readonly removeSkill = output<string>();

  protected readonly categoryMeta = SKILL_CATEGORY_META;
  protected readonly levelLabels = SKILL_LEVEL_LABELS;
  protected readonly levelSteps: ActorSkillLevel[] = [1, 2, 3, 4, 5];

  protected readonly categoryMetaItem = computed(
    () => this.categoryMeta[this.skill().category],
  );

  protected readonly skillTags = computed(() =>
    normalizeSkillTags(this.skill().tags as string[] | string | null | undefined),
  );

  protected readonly visibleTags = computed(() => this.skillTags().slice(0, 3));

  protected readonly hiddenTagsCount = computed(() => Math.max(0, this.skillTags().length - 3));

  protected readonly worksLabel = computed(() => {
    const n = this.portfolioCount();
    if (n === 0) return 'Нет работ';
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} работа`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} работы`;
    return `${n} работ`;
  });

  onCardClick(): void {
    this.selectSkill.emit(this.skill());
  }

  onAddWorkClick(event: Event): void {
    event.stopPropagation();
    this.addWork.emit(this.skill());
  }

  onEditClick(event: Event): void {
    event.stopPropagation();
    this.editSkill.emit(this.skill());
  }

  onRemoveClick(event: Event): void {
    event.stopPropagation();
    this.removeSkill.emit(this.skill().id);
  }
}
