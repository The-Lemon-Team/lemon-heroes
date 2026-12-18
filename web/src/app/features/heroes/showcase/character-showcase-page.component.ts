import { ChangeDetectionStrategy, Component, DestroyRef, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type {
  HeroMediaAttachmentDto,
  HeroPathwayEventDto,
  HeroPortfolioItemDto,
  HeroRelationType,
  TowerAchievementDto,
} from '@lemon/heroes-sdk';
import type {
  HeroAchievementsResponseDto,
  HeroProgressionDto,
  HeroicPathResponseDto,
  SpacePresenceMapResponseDto,
} from '@lemon/space-sdk';
import {
  CharacterShowcaseAsset,
  CharacterViewNote,
  CreateCharacterViewRequest,
  CreateShowcaseAssetRequest,
  UpdateShowcaseAssetRequest,
  UpsertActorSkillRequest,
} from '../../../core/models/showcase.models';
import { CharacterShowcaseService } from '../../../core/services/character-showcase.service';
import { HeroesApiService } from '../../../core/services/heroes-api.service';
import { ProfileService } from '../../../core/services/profile.service';
import {
  PortfolioItemModalComponent,
  PortfolioItemModalSavePayload,
} from '../../portfolio/portfolio-item-modal.component';
import { CharacterAssetDeleteModalComponent } from './character-asset-delete-modal.component';
import { CharacterAssetEditModalComponent } from './character-asset-edit-modal.component';
import { CharacterAssetPreviewModalComponent } from './character-asset-preview-modal.component';
import { CharacterAssetUploadModalComponent } from './character-asset-upload-modal.component';
import {
  CharacterAvatarCropModalComponent,
  CroppedAvatarPayload,
} from './character-avatar-crop-modal.component';
import { CharacterAchievementsChapterComponent } from './character-achievements-chapter.component';
import { CharacterAvatarPreviewModalComponent } from './character-avatar-preview-modal.component';
import { CharacterCardsShelfComponent } from './character-cards-shelf.component';
import { CharacterPathwayPanelComponent } from './character-pathway-panel.component';
import { CharacterXpPathChapterComponent } from './character-xp-path-chapter.component';
import { CharacterProfileInsightsComponent } from './character-profile-insights.component';
import { CharacterRolesSectionComponent } from './character-roles-section.component';
import { CharacterRelationsPanelComponent } from './character-relations-panel.component';
import { CharacterShowcaseGalleryComponent } from './character-showcase-gallery.component';
import { CharacterShowcaseHeroHeaderComponent } from './character-showcase-hero-header.component';
import { CharacterSkillsPanelComponent } from './character-skills-panel.component';
import { CharacterViewDeleteModalComponent } from './character-view-delete-modal.component';
import { CharacterViewsStreamComponent } from './character-views-stream.component';

@Component({
  selector: 'app-character-showcase-page',
  standalone: true,
  imports: [
    RouterLink,
    CharacterShowcaseHeroHeaderComponent,
    CharacterRolesSectionComponent,
    CharacterProfileInsightsComponent,
    CharacterCardsShelfComponent,
    CharacterRelationsPanelComponent,
    CharacterAchievementsChapterComponent,
    CharacterXpPathChapterComponent,
    CharacterPathwayPanelComponent,
    CharacterShowcaseGalleryComponent,
    CharacterSkillsPanelComponent,
    CharacterViewDeleteModalComponent,
    CharacterViewsStreamComponent,
    CharacterAssetUploadModalComponent,
    CharacterAvatarCropModalComponent,
    CharacterAvatarPreviewModalComponent,
    CharacterAssetDeleteModalComponent,
    CharacterAssetEditModalComponent,
    CharacterAssetPreviewModalComponent,
    PortfolioItemModalComponent,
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

  readonly actorId = signal<string>('actor-alisa');
  readonly selectedVector = signal<string | null>(null);
  readonly uploadModalOpen = signal<boolean>(false);
  readonly cropModalOpen = signal<boolean>(false);
  readonly cropSourceUrl = signal<string | null>(null);
  readonly cropFilename = signal<string>('avatar.png');
  readonly assetPendingDelete = signal<CharacterShowcaseAsset | null>(null);
  readonly assetBeingEdited = signal<CharacterShowcaseAsset | null>(null);
  readonly assetBeingPreviewedId = signal<string | null>(null);
  readonly adHocPreviewAsset = signal<CharacterShowcaseAsset | null>(null);
  readonly viewPendingDelete = signal<CharacterViewNote | null>(null);
  readonly avatarPreviewOpen = signal<boolean>(false);
  readonly portfolioModalOpen = signal<boolean>(false);
  readonly editingPortfolioItem = signal<HeroPortfolioItemDto | null>(null);
  readonly prefillPortfolioSkillIds = signal<string[]>([]);
  readonly prefillPortfolioAsset = signal<CharacterShowcaseAsset | null>(null);
  readonly pathwayEvents = signal<HeroPathwayEventDto[]>([]);
  readonly heroAchievements = signal<TowerAchievementDto[]>([]);
  readonly spacePath = signal<(HeroicPathResponseDto & { spaceConnected?: boolean }) | null>(null);
  readonly spacePresenceMap = signal<(SpacePresenceMapResponseDto & { spaceConnected?: boolean }) | null>(null);
  readonly spaceProgression = signal<(HeroProgressionDto & { spaceConnected?: boolean }) | null>(null);
  readonly spaceAchievements = signal<(HeroAchievementsResponseDto & { spaceConnected?: boolean }) | null>(null);

  readonly assetBeingPreviewed = computed(() => {
    const id = this.assetBeingPreviewedId();
    const data = this.activeShowcase();
    if (id && data) {
      const found = data.assets.find((a) => a.id === id);
      if (found) return found;
    }
    return this.adHocPreviewAsset();
  });

  readonly isAdHocPreview = computed(() => !this.assetBeingPreviewedId() && Boolean(this.adHocPreviewAsset()));
  readonly allHeroesList = computed(() => this.heroesApi.heroes?.() ?? []);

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

  private lastIncludeTestSeen: boolean | null = null;

  constructor() {
    effect(() => {
      const flag = this.heroesApi.includeTestSessions?.() ?? false;
      const id = this.actorId();
      if (this.lastIncludeTestSeen !== null && this.lastIncludeTestSeen !== flag && id) {
        void this.loadHeroProgress(id);
      }
      this.lastIncludeTestSeen = flag;
    });
  }

  ngOnInit(): void {
    void this.heroesApi.loadHeroes?.().catch(() => undefined);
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
        this.adHocPreviewAsset.set(null);
        this.viewPendingDelete.set(null);
        this.avatarPreviewOpen.set(false);
        this.portfolioModalOpen.set(false);
        this.editingPortfolioItem.set(null);
        this.prefillPortfolioSkillIds.set([]);
        this.prefillPortfolioAsset.set(null);
        this.closeCropModal();
        void this.showcaseService.loadShowcase(id, { includeSeasons: true });
        void this.loadHeroProgress(id);
      });
  }

  private async loadHeroProgress(idOrHandle: string): Promise<void> {
    const [pathway, achievements, sPath, sPresence, sProg, sAch] = await Promise.all([
      this.heroesApi.getHeroPathway?.(idOrHandle)?.catch(() => []) ?? Promise.resolve([]),
      this.heroesApi.listAchievements?.({ heroId: idOrHandle })?.catch(() => []) ?? Promise.resolve([]),
      this.heroesApi.getHeroSpacePath?.(idOrHandle)?.catch(() => null) ?? Promise.resolve(null),
      this.heroesApi.getSpacePresenceMap?.()?.catch(() => null) ?? Promise.resolve(null),
      this.heroesApi.getHeroSpaceProgression?.(idOrHandle)?.catch(() => null) ?? Promise.resolve(null),
      this.heroesApi.getHeroSpaceAchievements?.(idOrHandle)?.catch(() => null) ?? Promise.resolve(null),
    ]);
    this.pathwayEvents.set(pathway);
    this.heroAchievements.set(achievements);
    this.spacePath.set(sPath);
    this.spacePresenceMap.set(sPresence);
    this.spaceProgression.set(sProg);
    this.spaceAchievements.set(sAch);
  }

  ngOnDestroy(): void {
    this.showcaseService.clearShowcase?.();
  }

  async handleUploadAssets(payloads: CreateShowcaseAssetRequest[]): Promise<void> {
    await this.showcaseService.addAssetsBatch(this.actorId(), payloads);
    this.uploadModalOpen.set(false);
  }

  async handleConfirmDeleteAsset(asset: CharacterShowcaseAsset): Promise<void> {
    await this.showcaseService.deleteAsset(this.actorId(), asset.id);
    if (this.assetBeingPreviewedId() === asset.id) {
      this.assetBeingPreviewedId.set(null);
    }
    if (this.adHocPreviewAsset()?.id === asset.id) {
      this.adHocPreviewAsset.set(null);
    }
    this.assetPendingDelete.set(null);
  }

  async handleSaveAssetEdit(event: {
    assetId: string;
    payload: UpdateShowcaseAssetRequest;
  }): Promise<void> {
    const updated = await this.showcaseService.updateAsset(this.actorId(), event.assetId, event.payload);
    if (this.assetBeingPreviewedId() === event.assetId && updated.id !== event.assetId) {
      this.assetBeingPreviewedId.set(updated.id);
    }
    this.assetBeingEdited.set(null);
  }

  openGalleryAssetPreview(asset: CharacterShowcaseAsset): void {
    this.adHocPreviewAsset.set(null);
    this.assetBeingPreviewedId.set(asset.id);
  }

  closeAssetPreview(): void {
    this.assetBeingPreviewedId.set(null);
    this.adHocPreviewAsset.set(null);
  }

  openViewMediaPreview(ev: { note: CharacterViewNote; media: HeroMediaAttachmentDto }): void {
    const data = this.activeShowcase();
    const matched = data?.assets.find(
      (a) =>
        (ev.media.mediaAssetId && a.mediaAssetId === ev.media.mediaAssetId) ||
        a.url === ev.media.url,
    );
    if (matched) {
      this.openGalleryAssetPreview(matched);
      return;
    }
    this.assetBeingPreviewedId.set(null);
    this.adHocPreviewAsset.set({
      id: `view-media-${ev.note.id}`,
      actorId: data?.actor.id || this.actorId(),
      mediaAssetId: ev.media.mediaAssetId ?? null,
      slot: 'GALLERY',
      intent: 'showcase',
      vectorTag: null,
      title: ev.media.caption || ev.note.title || ev.media.filename || 'Медиа из заметки',
      caption: ev.note.text,
      url: ev.media.url,
      thumbnailUrl: ev.media.thumbnailUrl || ev.media.url,
      filename: ev.media.filename ?? null,
      mimeType: ev.media.mimeType ?? 'image/png',
      sourceAssetId: null,
      style: null,
      prompt: null,
      tags: ev.note.tags ?? [],
      visibility: 'PUBLIC',
      sortOrder: 0,
      usageCount: 0,
      source: 'SEED',
      createdAt: ev.note.createdAt,
    });
  }

  isAssetCurrentAvatar(asset: CharacterShowcaseAsset | null): boolean {
    const current = this.activeShowcase()?.actor.avatarImageUrl?.trim();
    if (!current || !asset) return false;
    if (current === asset.url.trim() || (asset.thumbnailUrl && current === asset.thumbnailUrl.trim())) {
      return true;
    }
    return Boolean(asset.mediaAssetId && current.includes(`/api/media/${asset.mediaAssetId}/`));
  }

  async handlePublishView(payload: CreateCharacterViewRequest): Promise<void> {
    await this.showcaseService.publishViewNote(this.actorId(), payload);
  }

  async handleTogglePinView(note: CharacterViewNote): Promise<void> {
    await this.showcaseService.togglePinViewNote(this.actorId(), note);
  }

  async handleConfirmDeleteView(note: CharacterViewNote): Promise<void> {
    await this.showcaseService.deleteViewNote(this.actorId(), note.id);
    this.viewPendingDelete.set(null);
  }

  async handleSaveSkill(payload: UpsertActorSkillRequest): Promise<void> {
    await this.showcaseService.upsertSkill(this.actorId(), payload);
  }

  async handleRemoveSkill(skillId: string): Promise<void> {
    await this.showcaseService.deleteSkill(this.actorId(), skillId);
  }

  openCreatePortfolioModal(skillId: string | null): void {
    this.editingPortfolioItem.set(null);
    this.prefillPortfolioAsset.set(null);
    this.prefillPortfolioSkillIds.set(skillId ? [skillId] : []);
    this.portfolioModalOpen.set(true);
  }

  openCreatePortfolioFromAsset(asset: CharacterShowcaseAsset): void {
    this.editingPortfolioItem.set(null);
    this.prefillPortfolioSkillIds.set([]);
    this.prefillPortfolioAsset.set(asset);
    this.portfolioModalOpen.set(true);
  }

  openEditPortfolioModal(item: HeroPortfolioItemDto): void {
    this.prefillPortfolioAsset.set(null);
    this.prefillPortfolioSkillIds.set([]);
    this.editingPortfolioItem.set(item);
    this.portfolioModalOpen.set(true);
  }

  closePortfolioModal(): void {
    this.portfolioModalOpen.set(false);
    this.editingPortfolioItem.set(null);
    this.prefillPortfolioSkillIds.set([]);
    this.prefillPortfolioAsset.set(null);
  }

  async handleSavePortfolioWork(payload: PortfolioItemModalSavePayload): Promise<void> {
    if (payload.editingId) {
      await this.showcaseService.updatePortfolioWork(this.actorId(), payload.editingId, payload.data);
    } else {
      await this.showcaseService.createPortfolioWork(this.actorId(), payload.data);
    }
    this.closePortfolioModal();
  }

  async handleDeletePortfolioWork(item: HeroPortfolioItemDto): Promise<void> {
    await this.showcaseService.deletePortfolioWork(this.actorId(), item.id);
  }

  async handleAddRelation(relationType: 'FOLLOW' | 'ALLY' | 'RIVAL'): Promise<void> {
    const sourceId = this.profile.activeHeroId();
    const targetId = this.activeShowcase()?.actor.id;
    if (!targetId || sourceId === targetId) return;
    await this.heroesApi.addRelation(sourceId, targetId, relationType);
    await this.showcaseService.loadShowcase(this.actorId(), { includeSeasons: true });
  }

  async handleCreateRelation(ev: { targetHeroId: string; relationType: HeroRelationType; note?: string }): Promise<void> {
    const sourceId = this.activeShowcase()?.actor.id || this.profile.activeHeroId();
    if (!ev.targetHeroId || sourceId === ev.targetHeroId) return;
    await this.heroesApi.addRelation(sourceId, ev.targetHeroId, ev.relationType, ev.note);
    await this.showcaseService.loadShowcase(this.actorId(), { includeSeasons: true });
  }

  async handleRemoveRelation(ev: { sourceHeroId: string; targetHeroId: string; relationType: HeroRelationType }): Promise<void> {
    await this.heroesApi.removeRelation?.(ev.sourceHeroId, ev.targetHeroId, ev.relationType);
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

  async handleRestoreArchivedHero(actorId: string): Promise<void> {
    await this.heroesApi.restoreHero(actorId);
    await this.showcaseService.loadShowcase(actorId, { includeSeasons: true });
    await this.loadHeroProgress(actorId);
  }
}

