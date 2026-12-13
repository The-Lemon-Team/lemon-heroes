import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  ActorSkillDto,
  HeroCardProfileDto,
  HeroPortfolioGalleryItemDto,
  HeroPortfolioItemDto,
} from '@lemon/heroes-sdk';
import { ModalOverlayDirective } from '../../core/directives/modal-overlay.directive';
import {
  getHeroRankBadge,
  PORTFOLIO_WORK_TYPE_META,
  TOWER_META,
} from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import {
  buildPortfolioMetrics,
  getPortfolioCardTheme,
  resolvePortfolioGallery,
  resolvePortfolioSkills,
} from './portfolio-card-theme.utils';
import { PortfolioDetailHeroStageComponent } from './portfolio-detail-hero-stage.component';
import { PortfolioDetailInsightsComponent } from './portfolio-detail-insights.component';

@Component({
  selector: 'app-portfolio-detail-modal',
  standalone: true,
  imports: [
    RouterLink,
    ModalOverlayDirective,
    ActorAvatarComponent,
    PortfolioDetailHeroStageComponent,
    PortfolioDetailInsightsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-detail-modal.component.html',
  styleUrl: './portfolio-detail-modal.component.css',
})
export class PortfolioDetailModalComponent {
  readonly item = input<HeroPortfolioItemDto | null>(null);
  readonly hero = input<HeroCardProfileDto | null>(null);
  readonly skillLookup = input<Record<string, ActorSkillDto>>({});
  readonly canEdit = input<boolean>(true);
  readonly settingMain = input<boolean>(false);

  readonly close = output<void>();
  readonly edit = output<HeroPortfolioItemDto>();
  readonly filterBySkill = output<string>();
  readonly setMainGalleryItem = output<{
    item: HeroPortfolioItemDto;
    galleryItem: HeroPortfolioGalleryItemDto;
  }>();

  protected readonly towerMeta = TOWER_META;
  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;
  protected readonly getHeroRankBadge = getHeroRankBadge;

  readonly fillFrame = signal<boolean>(false);
  readonly activeGalleryIndex = signal<number>(0);
  readonly lightboxOpen = signal<boolean>(false);
  readonly copiedPrompt = signal<boolean>(false);
  readonly copiedLink = signal<boolean>(false);

  private readonly scrollBodyRef = viewChild<ElementRef<HTMLElement>>('scrollBody');

  readonly theme = computed(() => {
    const current = this.item();
    return getPortfolioCardTheme(current?.workType ?? 'EXAMPLE');
  });

  readonly gallery = computed(() => resolvePortfolioGallery(this.item()));

  readonly activeLightboxPhoto = computed<HeroPortfolioGalleryItemDto | null>(() => {
    const list = this.gallery();
    if (list.length === 0) return null;
    const idx = Math.max(0, Math.min(this.activeGalleryIndex(), list.length - 1));
    return list[idx] ?? list[0] ?? null;
  });

  readonly metrics = computed(() => buildPortfolioMetrics(this.item()?.metrics));

  readonly resolvedSkills = computed(() => {
    const current = this.item();
    if (!current) return [];
    return resolvePortfolioSkills(current.skillIds, this.skillLookup());
  });

  readonly heroDisplayName = computed(() => {
    const current = this.item();
    return current?.heroName || this.hero()?.name || current?.heroId || '';
  });

  readonly heroRankText = computed(() => {
    const h = this.hero();
    if (!h?.guildRank && !h?.rankLabel) return null;
    return getHeroRankBadge(h.guildRank, h.rankLabel);
  });

  private lastItemId: string | null = null;
  private copyPromptTimer: ReturnType<typeof setTimeout> | null = null;
  private copyLinkTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(
      () => {
        const current = this.item();
        const nextId = current?.id ?? null;
        if (nextId !== this.lastItemId) {
          this.lastItemId = nextId;
          const list = resolvePortfolioGallery(current);
          const mainIdx = list.findIndex((g) => g.isMain);
          this.activeGalleryIndex.set(mainIdx >= 0 ? mainIdx : 0);
          this.resetTransientState();
        }
      },
      { allowSignalWrites: true },
    );
  }

  onOverlayClose(): void {
    if (this.lightboxOpen()) {
      this.lightboxOpen.set(false);
      return;
    }
    this.onDismiss();
  }

  stepGalleryPhoto(delta: -1 | 1): void {
    const total = this.gallery().length;
    if (total <= 1) return;
    this.activeGalleryIndex.update((idx) => (idx + delta + total) % total);
  }

  onSetAsMain(galleryItem: HeroPortfolioGalleryItemDto): void {
    const current = this.item();
    if (!current || this.settingMain()) return;
    this.setMainGalleryItem.emit({ item: current, galleryItem });
  }

  onDismiss(): void {
    this.resetTransientState();
    this.close.emit();
  }

  onEditClick(): void {
    const current = this.item();
    if (!current) return;
    this.edit.emit(current);
  }

  onSkillClick(skillId: string): void {
    this.filterBySkill.emit(skillId);
    this.onDismiss();
  }

  copyPrompt(prompt: string): void {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    void navigator.clipboard?.writeText(trimmed);
    this.copiedPrompt.set(true);
    if (this.copyPromptTimer !== null) clearTimeout(this.copyPromptTimer);
    this.copyPromptTimer = setTimeout(() => {
      this.copiedPrompt.set(false);
      this.copyPromptTimer = null;
    }, 1800);
  }

  copyShareLink(item: HeroPortfolioItemDto): void {
    if (typeof window === 'undefined') return;
    const url = new URL('/portfolio', window.location.origin);
    url.searchParams.set('itemId', item.id);
    void navigator.clipboard?.writeText(url.toString());
    this.copiedLink.set(true);
    if (this.copyLinkTimer !== null) clearTimeout(this.copyLinkTimer);
    this.copyLinkTimer = setTimeout(() => {
      this.copiedLink.set(false);
      this.copyLinkTimer = null;
    }, 1800);
  }

  private resetTransientState(): void {
    this.fillFrame.set(false);
    this.lightboxOpen.set(false);
    this.copiedPrompt.set(false);
    this.copiedLink.set(false);
    const bodyEl = this.scrollBodyRef()?.nativeElement;
    if (bodyEl) {
      bodyEl.scrollTop = 0;
    }
    if (this.copyPromptTimer !== null) {
      clearTimeout(this.copyPromptTimer);
      this.copyPromptTimer = null;
    }
    if (this.copyLinkTimer !== null) {
      clearTimeout(this.copyLinkTimer);
      this.copyLinkTimer = null;
    }
  }
}
