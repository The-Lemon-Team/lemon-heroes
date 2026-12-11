import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TowerDetailDto } from '@lemon/heroes-sdk';
import { environment } from '../../../environments/environment';
import { HeroesApiService } from '../../core/services/heroes-api.service';
import { getAccentPillClasses, isAudioMedia, isVideoMedia } from '../../core/utils/hero-ui.utils';
import { ActorAvatarComponent } from '../../shared/components/actor-avatar.component';
import { TowerMembersListComponent } from './tower-members-list.component';

@Component({
  selector: 'app-tower-profile-page',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent, TowerMembersListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tower-profile-page.component.html',
})
export class TowerProfilePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly api = inject(HeroesApiService);
  protected readonly accentPill = getAccentPillClasses;
  protected readonly isAudioMedia = isAudioMedia;
  protected readonly isVideoMedia = isVideoMedia;
  protected readonly spaceWebUrl = environment.spaceWebUrl;

  readonly detail = signal<TowerDetailDto | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        void this.load(params.get('slug') || 'genesis');
      });
  }

  private async load(slug: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.detail.set(await this.api.getTower(slug));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      this.detail.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
