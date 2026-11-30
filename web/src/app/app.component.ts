import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { HeroesApiService } from './core/services/heroes-api.service';
import { ProfileService } from './core/services/profile.service';
import { ThemeService } from './core/services/theme.service';
import { ActorAvatarComponent } from './shared/components/actor-avatar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [AsyncPipe, RouterOutlet, RouterLink, RouterLinkActive, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
})
export class AppComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly profile = inject(ProfileService);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly universeWebUrl = environment.universeWebUrl;

  readonly activeHero = computed(() => {
    const id = this.profile.activeHeroId();
    return this.heroesApi.heroes().find((h) => h.id === id) ?? null;
  });
}
