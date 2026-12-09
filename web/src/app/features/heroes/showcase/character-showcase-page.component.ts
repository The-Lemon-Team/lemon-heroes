import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { HeroPathwayEventDto, TowerAchievementDto } from '@lemon/heroes-sdk';
import {
  CharacterShowcaseAsset,
  CreateCharacterViewRequest,
  CreateShowcaseAssetRequest,
  UpdateShowcaseAssetRequest,
  UpsertActorSkillRequest,
} from '../../../core/models/showcase.models';
import { CharacterShowcaseService } from '../../../core/services/character-showcase.service';
import { HeroesApiService } from '../../../core/services/heroes-api.service';
import { ProfileService } from '../../../core/services/profile.service';
import { ActorAvatarComponent } from '../../../shared/components/actor-avatar.component';
import { getAccentPillClasses } from '../../../core/utils/hero-ui.utils';
import { CharacterAssetDeleteModalComponent } from './character-asset-delete-modal.component';
import { CharacterAssetEditModalComponent } from './character-asset-edit-modal.component';
import { CharacterAssetPreviewModalComponent } from './character-asset-preview-modal.component';
import { CharacterAssetUploadModalComponent } from './character-asset-upload-modal.component';
import {
  CharacterAvatarCropModalComponent,
  CroppedAvatarPayload,
} from './character-avatar-crop-modal.component';
import { CharacterAvatarPreviewModalComponent } from './character-avatar-preview-modal.component';
import { CharacterShowcaseGalleryComponent } from './character-showcase-gallery.component';
import { CharacterSkillsPanelComponent } from './character-skills-panel.component';
import { CharacterViewsStreamComponent } from './character-views-stream.component';

@Component({
  selector: 'app-character-showcase-page',
  standalone: true,
  imports: [
    RouterLink,
    ActorAvatarComponent,
    CharacterShowcaseGalleryComponent,
    CharacterSkillsPanelComponent,
    CharacterViewsStreamComponent,
    CharacterAssetUploadModalComponent,
    CharacterAvatarCropModalComponent,
    CharacterAvatarPreviewModalComponent,
    CharacterAssetDeleteModalComponent,
    CharacterAssetEditModalComponent,
    CharacterAssetPreviewModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-showcase-page.component.html',
})
export class CharacterShowcasePageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly showcaseService = inject(CharacterShowcaseService);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly profile = inject(ProfileService);
  protected readonly getAccentPillClasses = getAccentPillClasses;

  readonly actorId = signal<string>('actor-alisa');
  readonly selectedVector = signal<string | null>(null);
  readonly uploadModalOpen = signal<boolean>(false);
  readonly cropModalOpen = signal<boolean>(false);
  readonly cropSourceUrl = signal<string | null>(null);
  readonly cropFilename = signal<string>('avatar.png');
  readonly assetPendingDelete = signal<CharacterShowcaseAsset | null>(null);
  readonly assetBeingEdited = signal<CharacterShowcaseAsset | null>(null);
  readonly assetBeingPreviewedId = signal<string | null>(null);
  readonly avatarPreviewOpen = signal<boolean>(false);
  readonly pathwayEvents = signal<HeroPathwayEventDto[]>([]);
  readonly heroAchievements = signal<TowerAchievementDto[]>([]);

  readonly assetBeingPreviewed = computed(() => {
    const id = this.assetBeingPreviewedId();
    const data = this.activeShowcase();
    if (!id || !data) return null;
    return data.assets.find((a) => a.id === id) ?? null;
  });

  readonly activeShowcase = computed(() => {
    const data = this.showcaseService.showcase();
    if (!data) return null;
    const key = this.actorId().trim().toLowerCase();
    if (
      data.actor.id.toLowerCase() !== key &&
      data.actor.handle.toLowerCase() !== key
    ) {
      return null;
    }
    return data;
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('actorId') || 'actor-alisa';
        this.actorId.set(id);
        this.selectedVector.set(null);
        this.uploadModalOpen.set(false);
        this.assetPendingDelete.set(null);
        this.assetBeingEdited.set(null);
        this.assetBeingPreviewedId.set(null);
        this.avatarPreviewOpen.set(false);
        this.closeCropModal();
        void this.showcaseService.loadShowcase(id, { includeSeasons: true });
        void this.loadHeroProgress(id);
      });
  }

  private async loadHeroProgress(idOrHandle: string): Promise<void> {
    const [pathway, achievements] = await Promise.all([
      this.heroesApi.getHeroPathway(idOrHandle).catch(() => []),
      this.heroesApi.listAchievements({ heroId: idOrHandle }).catch(() => []),
    ]);
    this.pathwayEvents.set(pathway);
    this.heroAchievements.set(achievements);
  }

  ngOnDestroy(): void {
    this.showcaseService.clearShowcase?.();
  }

  async handleUploadAssets(payloads: CreateShowcaseAssetRequest[]): Promise<void> {
    await this.showcaseService.addAssetsBatch(this.actorId(), payloads);
    this.uploadModalOpen.set(false);
  }

  async handleToggleFeatured(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.toggleFeatured(this.actorId(), asset);
  }

  async handleConfirmDeleteAsset(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.deleteAsset(this.actorId(), asset.id);
    if (this.assetBeingPreviewedId() === asset.id) {
      this.assetBeingPreviewedId.set(null);
    }
    this.assetPendingDelete.set(null);
  }

  async handleSaveAssetEdit(event: {
    assetId: string;
    payload: UpdateShowcaseAssetRequest;
  }): Promise<void> {
    await this.showcaseService.updateAsset(this.actorId(), event.assetId, event.payload);
    this.assetBeingEdited.set(null);
  }

  async handlePublishView(payload: CreateCharacterViewRequest): Promise<void> {
    await this.showcaseService.publishViewNote(this.actorId(), payload);
  }

  async handleSaveSkill(payload: UpsertActorSkillRequest): Promise<void> {
    await this.showcaseService.upsertSkill(this.actorId(), payload);
  }

  async handleRemoveSkill(skillId: string): Promise<void> {
    await this.showcaseService.deleteSkill(this.actorId(), skillId);
  }

  async handleAddRelation(relationType: 'FOLLOW' | 'ALLY' | 'RIVAL'): Promise<void> {
    const sourceId = this.profile.activeHeroId();
    const targetId = this.activeShowcase()?.actor.id;
    if (!targetId || sourceId === targetId) return;
    await this.heroesApi.addRelation(sourceId, targetId, relationType);
    await this.showcaseService.loadShowcase(this.actorId(), { includeSeasons: true });
  }

  async handleSetAssetAsAvatar(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.setAvatar(this.actorId(), {
      url: asset.url,
      showcaseAssetId: asset.source === 'SHOWCASE_DB' ? asset.id : undefined,
    });
  }

  onAvatarFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    this.cropSourceUrl.set(objectUrl);
    this.cropFilename.set(file.name);
    this.cropModalOpen.set(true);
  }

  openExistingAvatarCrop(avatarUrl: string): void {
    this.cropSourceUrl.set(avatarUrl);
    this.cropFilename.set(`${this.actorId()}-avatar.webp`);
    this.cropModalOpen.set(true);
  }

  closeCropModal(): void {
    const src = this.cropSourceUrl();
    if (src?.startsWith('blob:')) {
      URL.revokeObjectURL(src);
    }
    this.cropModalOpen.set(false);
    this.cropSourceUrl.set(null);
  }

  openAvatarPreview(event?: Event): void {
    if (event instanceof MouseEvent && event.detail > 0) {
      (event.currentTarget as HTMLElement | null)?.blur();
    }
    this.avatarPreviewOpen.set(true);
  }

  async handleCroppedAvatar(payload: CroppedAvatarPayload): Promise<void> {
    await this.showcaseService.setAvatar(this.actorId(), {
      file: payload.file,
      dataBase64: payload.dataBase64,
      filename: payload.filename,
      mimeType: payload.mimeType,
    });
    this.closeCropModal();
  }
}

