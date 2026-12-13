import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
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
  HeroPortfolioGalleryItemDto,
  HeroPortfolioItemDto,
  HeroPortfolioWorkType,
} from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { PORTFOLIO_WORK_TYPE_META } from '../../core/utils/hero-ui.utils';
import { resolvePortfolioGallery } from './portfolio-card-theme.utils';
import { PortfolioGalleryEditorComponent } from './portfolio-gallery-editor.component';

export interface PortfolioItemModalSavePayload {
  editingId: string | null;
  data: CreatePortfolioItemInput;
}

@Component({
  selector: 'app-portfolio-item-modal',
  standalone: true,
  imports: [FormsModule, ModalOverlayDirective, PortfolioGalleryEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-item-modal.component.html',
})
export class PortfolioItemModalComponent {
  private readonly heroesApi = inject(HeroesApiService);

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
  readonly galleryItems = signal<HeroPortfolioGalleryItemDto[]>([]);
  readonly loadedHeroAssets = signal<CharacterShowcaseAssetDto[]>([]);
  readonly uploadingMedia = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  title = '';
  subtitle = '';
  description = '';
  workType: HeroPortfolioWorkType = 'EXAMPLE';
  era = '';
  style = '';
  prompt = '';
  tagsText = '';
  isFeatured = false;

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

  readonly availableHeroAssets = computed<CharacterShowcaseAssetDto[]>(() => {
    const provided = this.heroAssets();
    if (provided.length > 0 && (!this.lockedHeroId() || this.selectedHeroId() === this.lockedHeroId())) {
      return provided;
    }
    return this.loadedHeroAssets();
  });

  constructor() {
    effect(
      () => {
        if (!this.isOpen()) return;
        this.hydrateFromInputs();
      },
      { allowSignalWrites: true },
    );

    effect(
      () => {
        if (!this.isOpen()) return;
        const heroId = this.selectedHeroId().trim();
        if (!heroId || this.heroAssets().length > 0) return;
        void this.loadAssetsForHero(heroId);
      },
      { allowSignalWrites: true },
    );
  }

  private async loadAssetsForHero(heroId: string): Promise<void> {
    try {
      const assets = await this.heroesApi.listHeroShowcaseAssets(heroId);
      if (this.selectedHeroId() === heroId) {
        this.loadedHeroAssets.set(assets);
      }
    } catch {
      if (this.selectedHeroId() === heroId) {
        this.loadedHeroAssets.set([]);
      }
    }
  }

  private hydrateFromInputs(): void {
    this.errorMsg.set(null);
    this.uploadError.set(null);

    const editing = this.editingItem();
    if (editing) {
      this.selectedHeroId.set(editing.heroId);
      this.selectedSkillIds.set([...editing.skillIds]);
      this.galleryItems.set(resolvePortfolioGallery(editing));
      this.title = editing.title;
      this.subtitle = editing.subtitle ?? '';
      this.description = editing.description ?? '';
      this.workType = editing.workType;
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
    this.galleryItems.set(
      asset
        ? [
            {
              id: `asset-${asset.id}`,
              url: asset.url,
              thumbnailUrl: asset.thumbnailUrl || asset.url,
              mediaAssetId: asset.mediaAssetId ?? null,
              showcaseAssetId: asset.id,
              source: 'SHOWCASE_ASSET',
              title: asset.title || asset.filename || null,
              caption: asset.caption || null,
              isMain: true,
            },
          ]
        : [],
    );
    this.title = asset?.title ?? '';
    this.subtitle = '';
    this.description = asset?.caption ?? '';
    this.workType = initSkills.length >= 2 ? 'SYNERGY' : 'EXAMPLE';
    this.era = '';
    this.style = asset?.style ?? '';
    this.prompt = asset?.prompt ?? '';
    this.tagsText = (asset?.tags ?? []).join(', ');
    this.isFeatured = false;
  }

  onHeroChange(nextHeroId: string): void {
    this.selectedHeroId.set(nextHeroId);
    this.selectedSkillIds.set([]);
    this.loadedHeroAssets.set([]);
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

  async handleUploadGalleryFiles(files: File[]): Promise<void> {
    if (!files.length || this.uploadingMedia()) return;
    const heroId = this.selectedHeroId().trim() || 'actor-yunosha';
    this.uploadingMedia.set(true);
    this.uploadError.set(null);

    try {
      const uploaded: HeroPortfolioGalleryItemDto[] = [];
      for (const file of files) {
        const res = await this.heroesApi.uploadMediaFile(file, {
          filename: file.name,
          folderPath: `universe/portfolio/${heroId}`,
          caption: this.title.trim() || file.name,
          tags: [`portfolio-hero:${heroId}`, 'portfolio', 'portfolio-gallery'],
        });
        const att = res?.attachment;
        if (att?.url) {
          uploaded.push({
            id: `hub-${att.mediaAssetId || Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            url: att.url,
            thumbnailUrl: att.thumbnailUrl || att.url,
            mediaAssetId: att.mediaAssetId ?? null,
            showcaseAssetId: null,
            source: 'MEDIA_HUB',
            title: file.name.replace(/\.[^.]+$/, ''),
            caption: null,
            isMain: false,
          });
        }
      }

      if (uploaded.length > 0) {
        this.galleryItems.update((prev) => {
          const merged = [...prev, ...uploaded];
          const hasMain = merged.some((g) => g.isMain);
          if (!hasMain && merged.length > 0) {
            merged[0] = { ...merged[0], isMain: true };
          }
          return merged;
        });
      }
    } catch (err) {
      this.uploadError.set(
        `Не удалось загрузить файл в Media Hub: ${err instanceof Error ? err.message : 'ошибка загрузки'}`,
      );
    } finally {
      this.uploadingMedia.set(false);
    }
  }

  onDismiss(): void {
    if (this.saving() || this.uploadingMedia()) return;
    this.errorMsg.set(null);
    this.uploadError.set(null);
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

    const gallery = this.galleryItems();
    const mainPhoto = gallery.find((g) => g.isMain) ?? gallery[0] ?? null;
    const linkedAssetIds = gallery
      .map((g) => g.showcaseAssetId)
      .filter((id): id is string => Boolean(id));

    this.save.emit({
      editingId: this.editingItem()?.id ?? null,
      data: {
        heroId,
        title,
        subtitle: this.subtitle.trim() || undefined,
        description: this.description.trim() || undefined,
        workType: this.workType,
        skillIds: this.selectedSkillIds(),
        assetIds: linkedAssetIds,
        gallery,
        coverUrl: mainPhoto?.url || undefined,
        thumbnailUrl: mainPhoto?.thumbnailUrl || mainPhoto?.url || undefined,
        mediaAssetId: mainPhoto?.mediaAssetId || undefined,
        era: this.era.trim() || undefined,
        style: this.style.trim() || undefined,
        prompt: this.prompt.trim() || undefined,
        tags,
        isFeatured: this.isFeatured,
      },
    });
  }
}
