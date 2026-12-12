import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import {
  ActorSkill,
  ActorSkillCategory,
  ActorSkillLevel,
  UpsertActorSkillRequest,
} from '../../../core/models/showcase.models';
import {
  normalizeSkillTags,
  SKILL_CATEGORY_META,
  SKILL_LEVEL_LABELS,
} from '../../../core/utils/hero-ui.utils';
import { CharacterPortfolioSectionComponent } from './character-portfolio-section.component';
import { CharacterSkillsGalleryComponent } from './character-skills-gallery.component';

const ALL_CATEGORIES: ActorSkillCategory[] = [
  'ENGINEERING',
  'ARCHITECTURE',
  'DESIGN',
  'STRATEGY',
  'COMMUNICATION',
  'AI_OPS',
  'CRAFT',
];

@Component({
  selector: 'app-character-skills-panel',
  standalone: true,
  imports: [FormsModule, CharacterSkillsGalleryComponent, CharacterPortfolioSectionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-skills-panel.component.html',
})
export class CharacterSkillsPanelComponent {
  readonly actorId = input<string>('');
  readonly actorName = input.required<string>();
  readonly skills = input<ActorSkill[]>([]);
  readonly portfolio = input<HeroPortfolioItemDto[]>([]);
  readonly engineeringRole = input<string | undefined>(undefined);
  readonly everydayRole = input<string | undefined>(undefined);
  readonly workConditions = input<string[]>([]);
  readonly submitting = input<boolean>(false);

  readonly saveSkill = output<UpsertActorSkillRequest>();
  readonly removeSkill = output<string>();
  readonly createWork = output<string | null>();
  readonly editWork = output<HeroPortfolioItemDto>();
  readonly deleteWork = output<HeroPortfolioItemDto>();

  protected readonly categoryMeta = SKILL_CATEGORY_META;
  protected readonly levelLabels = SKILL_LEVEL_LABELS;
  protected readonly categories = ALL_CATEGORIES;
  protected readonly levelSteps: ActorSkillLevel[] = [1, 2, 3, 4, 5];

  readonly selectedCategory = signal<'ALL' | ActorSkillCategory>('ALL');
  readonly selectedSkillId = signal<string | null>(null);
  readonly formOpen = signal<boolean>(false);
  readonly editingSkillId = signal<string | null>(null);

  private readonly galleryRef = viewChild(CharacterSkillsGalleryComponent);

  draftName = '';
  draftCategory: ActorSkillCategory = 'ENGINEERING';
  draftLevel: ActorSkillLevel = 4;
  draftDescription = '';
  draftTagsText = '';
  draftIsPrimary = false;

  readonly availableCategories = computed(() => {
    const present = new Set(this.skills().map((s) => s.category));
    return ALL_CATEGORIES.filter((cat) => present.has(cat));
  });

  readonly portfolioCountBySkill = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const work of this.portfolio()) {
      for (const skillId of work.skillIds) {
        counts[skillId] = (counts[skillId] ?? 0) + 1;
      }
    }
    return counts;
  });

  readonly filteredSkills = computed(() => {
    const cat = this.selectedCategory();
    const sorted = [...this.skills()].sort(
      (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)) || b.level - a.level,
    );
    if (cat === 'ALL') return sorted;
    return sorted.filter((s) => s.category === cat);
  });

  selectCategory(category: 'ALL' | ActorSkillCategory): void {
    this.selectedCategory.set(category);
    this.galleryRef()?.resetToStart();
  }

  toggleSkillSelection(skill: ActorSkill): void {
    this.selectedSkillId.update((current) => (current === skill.id ? null : skill.id));
  }

  openCreateForm(): void {
    this.resetDraft();
    this.editingSkillId.set(null);
    this.formOpen.set(true);
  }

  openEditForm(skill: ActorSkill): void {
    this.editingSkillId.set(skill.id);
    this.draftName = skill.name;
    this.draftCategory = skill.category;
    this.draftLevel = skill.level;
    this.draftDescription = skill.description ?? '';
    this.draftTagsText = normalizeSkillTags(skill.tags as string[] | string | undefined).join(', ');
    this.draftIsPrimary = Boolean(skill.isPrimary);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingSkillId.set(null);
    this.resetDraft();
  }

  submitForm(): void {
    const name = this.draftName.trim();
    if (!name) return;
    const tags = this.draftTagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    this.saveSkill.emit({
      ...(this.editingSkillId() ? { id: this.editingSkillId()! } : {}),
      name,
      category: this.draftCategory,
      level: Number(this.draftLevel) as ActorSkillLevel,
      ...(this.draftDescription.trim() ? { description: this.draftDescription.trim() } : {}),
      tags,
      isPrimary: this.draftIsPrimary,
      source: 'CUSTOM',
    });
    this.closeForm();
  }

  private resetDraft(): void {
    this.draftName = '';
    this.draftCategory = 'ENGINEERING';
    this.draftLevel = 4;
    this.draftDescription = '';
    this.draftTagsText = '';
    this.draftIsPrimary = false;
  }
}
