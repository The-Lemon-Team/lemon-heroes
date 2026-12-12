import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type {
  ActorSkillDto,
  CharacterShowcaseAssetDto,
  CreatePortfolioItemInput,
  HeroCardProfileDto,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
} from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';
import { PORTFOLIO_WORK_TYPE_META } from '../../core/utils/hero-ui.utils';

export interface PortfolioItemModalSavePayload {
  editingId: string | null;
  data: CreatePortfolioItemInput;
}

@Component({
  selector: 'app-portfolio-item-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-item-modal.component.html',
})
export class PortfolioItemModalComponent {
  readonly isOpen = input<boolean>(false);
  readonly heroes = input<HeroCardProfileDto[]>([]);
  readonly lockedHeroId = input<string | null>(null);
  readonly heroSkills = input<ActorSkillDto[] | null>(null);
  readonly heroAssets = input<CharacterShowcaseAssetDto[]>([]);
  readonly editingItem = input<HeroPortfolioItemDto | null>(null);
  readonly initialSkillIds = input<string[]>([]);
  readonly initialAsset = input<CharacterShowcaseAssetDto | null>(null);
  readonly saving = input<boolean>(false);

  readonly close = output<void>();
  readonly save = output<PortfolioItemModalSavePayload>();

  protected readonly workTypes: HeroPortfolioWorkType[] = ['EXAMPLE', 'CASE', 'CONCEPT', 'SYNERGY'];
  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;

  readonly selectedHeroId = signal<string>('');
  readonly selectedSkillIds = signal<string[]>([]);
  readonly selectedAssetIds = signal<string[]>([]);
  readonly errorMsg = signal<string | null>(null);

  title = '';
  subtitle = '';
  description = '';
  workType: HeroPortfolioWorkType = 'EXAMPLE';
  coverUrl = '';
  mediaAssetId = '';
  era = '';
  style = '';
  prompt = '';
  tagsText = '';
  isFeatured = false;
  uploadedDataBase64 = '';
  uploadedFilename = '';
  uploadedMimeType = '';

  readonly activeHero = computed<HeroCardProfileDto | null>(() => {
    const id = this.selectedHeroId();
    return this.heroes().find((h) => h.id === id) ?? null;
  });

  readonly availableSkills = computed(() => {
    const explicit = this.heroSkills();
    if (explicit && this.lockedHeroId() && this.selectedHeroId() === this.lockedHeroId()) {
      return explicit;
    }
    return this.activeHero()?.skills ?? explicit ?? [];
  });

  readonly imageAssets = computed(() =>
    this.heroAssets().filter((a) => !a.mimeType?.startsWith('audio/') && !a.mimeType?.startsWith('video/')),
  );

  constructor() {
    effect(
      () => {
        if (!this.isOpen()) return;
        this.hydrateFromInputs();
      },
      { allowSignalWrites: true },
    );
  }

  private hydrateFromInputs(): void {
    this.errorMsg.set(null);
    this.uploadedDataBase64 = '';
    this.uploadedFilename = '';
    this.uploadedMimeType = '';

    const editing = this.editingItem();
    if (editing) {
      this.selectedHeroId.set(editing.heroId);
      this.selectedSkillIds.set([...editing.skillIds]);
      this.selectedAssetIds.set([...editing.assetIds]);
      this.title = editing.title;
      this.subtitle = editing.subtitle ?? '';
      this.description = editing.description ?? '';
      this.workType = editing.workType;
      this.coverUrl = editing.coverUrl ?? '';
      this.mediaAssetId = editing.mediaAssetId ?? '';
      this.era = editing.era ?? '';
      this.style = editing.style ?? '';
      this.prompt = editing.prompt ?? '';
      this.tagsText = (editing.tags ?? []).join(', ');
      this.isFeatured = Boolean(editing.isFeatured);
      return;
    }

    const heroId = this.lockedHeroId() || this.heroes()[0]?.id || 'actor-yunosha';
    this.selectedHeroId.set(heroId);
    const asset = this.initialAsset();
    const initSkills = this.initialSkillIds().filter(Boolean);
    this.selectedSkillIds.set(initSkills);
    this.selectedAssetIds.set(asset ? [asset.id] : []);
    this.title = asset?.title ?? '';
    this.subtitle = '';
    this.description = asset?.caption ?? '';
    this.workType = initSkills.length >= 2 ? 'SYNERGY' : 'EXAMPLE';
    this.coverUrl = asset?.url ?? '';
    this.mediaAssetId = asset?.mediaAssetId ?? '';
    this.era = '';
    this.style = asset?.style ?? '';
    this.prompt = asset?.prompt ?? '';
    this.tagsText = (asset?.tags ?? []).join(', ');
    this.isFeatured = false;
  }

  onHeroChange(nextHeroId: string): void {
    this.selectedHeroId.set(nextHeroId);
    this.selectedSkillIds.set([]);
  }

  toggleSkill(skillId: string): void {
    this.selectedSkillIds.update((list) => {
      const next = list.includes(skillId) ? list.filter((id) => id !== skillId) : [...list, skillId];
      if (next.length >= 2 && this.workType === 'EXAMPLE') {
        this.workType = 'SYNERGY';
      }
      return next;
    });
  }

  pickShowcaseAsset(asset: CharacterShowcaseAssetDto): void {
    this.coverUrl = asset.url;
    this.mediaAssetId = asset.mediaAssetId ?? '';
    if (!this.style && asset.style) this.style = asset.style;
    if (!this.prompt && asset.prompt) this.prompt = asset.prompt;
    this.selectedAssetIds.update((list) => (list.includes(asset.id) ? list : [...list, asset.id]));
  }

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.uploadedDataBase64 = String(reader.result || '');
      this.uploadedFilename = file.name;
      this.uploadedMimeType = file.type || 'image/png';
    };
    reader.readAsDataURL(file);
  }

  onDismiss(): void {
    if (this.saving()) return;
    this.errorMsg.set(null);
    this.close.emit();
  }

  submit(): void {
    const title = this.title.trim();
    if (!title) {
      this.errorMsg.set('Укажите название работы.');
      return;
    }
    const heroId = this.selectedHeroId().trim();
    if (!heroId) {
      this.errorMsg.set('Выберите героя.');
      return;
    }
    const tags = this.tagsText
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    this.save.emit({
      editingId: this.editingItem()?.id ?? null,
      data: {
        heroId,
        title,
        subtitle: this.subtitle.trim() || undefined,
        description: this.description.trim() || undefined,
        workType: this.workType,
        skillIds: this.selectedSkillIds(),
        assetIds: this.selectedAssetIds(),
        coverUrl: this.coverUrl.trim() || undefined,
        mediaAssetId: this.mediaAssetId.trim() || undefined,
        ...(this.uploadedDataBase64
          ? {
              dataBase64: this.uploadedDataBase64,
              filename: this.uploadedFilename,
              mimeType: this.uploadedMimeType,
            }
          : {}),
        era: this.era.trim() || undefined,
        style: this.style.trim() || undefined,
        prompt: this.prompt.trim() || undefined,
        tags,
        isFeatured: this.isFeatured,
      },
    });
  }
}
