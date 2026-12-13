import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { HeroPortfolioGalleryItemDto, HeroPortfolioItemDto } from '@lemon/heroes-sdk';
import { SmoothImageDirective } from '../../core/directives/smooth-image.directive';
import { PORTFOLIO_WORK_TYPE_META } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { getGallerySourceLabel, getPortfolioCardTheme } from './portfolio-card-theme.utils';

@Component({
  selector: 'app-portfolio-detail-hero-stage',
  standalone: true,
  imports: [ActorAvatarComponent, SmoothImageDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-detail-hero-stage.component.html',
  styleUrl: './portfolio-detail-hero-stage.component.css',
})
export class PortfolioDetailHeroStageComponent {
  readonly item = input.required<HeroPortfolioItemDto>();
  readonly gallery = input<HeroPortfolioGalleryItemDto[]>([]);
  readonly activeIndex = input<number>(0);
  readonly fillFrame = input<boolean>(false);
  readonly canEdit = input<boolean>(true);
  readonly settingMain = input<boolean>(false);

  readonly selectGalleryIndex = output<number>();
  readonly setAsMain = output<HeroPortfolioGalleryItemDto>();
  readonly toggleFill = output<void>();
  readonly openLightbox = output<void>();

  protected readonly workTypeMeta = PORTFOLIO_WORK_TYPE_META;
  protected readonly getSourceLabel = getGallerySourceLabel;

  readonly theme = computed(() => getPortfolioCardTheme(this.item().workType));

  readonly activePhoto = computed<HeroPortfolioGalleryItemDto | null>(() => {
    const list = this.gallery();
    if (list.length === 0) return null;
    const idx = Math.max(0, Math.min(this.activeIndex(), list.length - 1));
    return list[idx] ?? list[0] ?? null;
  });

  readonly mediaUrl = computed(() => {
    const photo = this.activePhoto();
    if (photo?.url) return photo.url;
    return this.item().coverUrl || this.item().thumbnailUrl || null;
  });

  stepPhoto(delta: -1 | 1): void {
    const total = this.gallery().length;
    if (total <= 1) return;
    const next = (this.activeIndex() + delta + total) % total;
    this.selectGalleryIndex.emit(next);
  }
}
