import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { NotificationsBusService } from './core/notifications/notifications-bus.service';
import { HeroesApiService } from './core/services/heroes-api.service';
import { ProfileService } from './core/services/profile.service';
import { ThemeService } from './core/services/theme.service';
import { ActorAvatarComponent } from './shared/components/actor-avatar.component';
import { HeroNotificationsBannerComponent } from './shared/components/hero-notifications-banner.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    AsyncPipe,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ActorAvatarComponent,
    HeroNotificationsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit {
  protected readonly theme = inject(ThemeService);
  protected readonly profile = inject(ProfileService);
  protected readonly heroesApi = inject(HeroesApiService);
  protected readonly notificationsBus = inject(NotificationsBusService);
  protected readonly universeWebUrl = environment.universeWebUrl;

  readonly activeHero = computed(() => {
    const id = this.profile.activeHeroId();
    return this.heroesApi.heroes().find((h) => h.id === id) ?? null;
  });

  ngOnInit(): void {
    void this.heroesApi.ensureHeroesLoaded().catch(() => undefined);
    void this.notificationsBus.loadNotifications().catch(() => undefined);
  }
}
