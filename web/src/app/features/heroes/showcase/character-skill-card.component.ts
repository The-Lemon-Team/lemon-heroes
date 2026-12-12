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
})
export class CharacterSkillCardComponent {
  readonly skill = input.required<ActorSkill>();

  readonly editSkill = output<ActorSkill>();
  readonly removeSkill = output<string>();

  protected readonly categoryMeta = SKILL_CATEGORY_META;
  protected readonly levelLabels = SKILL_LEVEL_LABELS;
  protected readonly levelSteps: ActorSkillLevel[] = [1, 2, 3, 4, 5];

  protected readonly skillTags = computed(() =>
    normalizeSkillTags(this.skill().tags as string[] | string | null | undefined),
  );
}
