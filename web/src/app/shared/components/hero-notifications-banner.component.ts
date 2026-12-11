import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HeroNotificationDto } from '@lemon/heroes-sdk';
import { ActorAvatarComponent } from './actor-avatar.component';

@Component({
  selector: 'app-hero-notifications-banner',
  standalone: true,
  imports: [RouterLink, ActorAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-notifications-banner.component.html',
})
export class HeroNotificationsBannerComponent {
  readonly allNotifications = input<HeroNotificationDto[]>([]);
  readonly primaryNotifications = input<HeroNotificationDto[]>([]);
  readonly boardNotifications = input<HeroNotificationDto[]>([]);
  readonly boardSlug = input<string>('lemon-heroes-notifications');
  readonly boardUrl = input<string>('http://192.168.1.100:4260/boards/lemon-heroes-notifications');
  readonly hasDismissed = input<boolean>(false);
  readonly drawerOpen = input<boolean>(false);
  readonly drawerTab = input<'ALL' | 'BOARD'>('ALL');

  readonly dismiss = output<string>();
  readonly restoreAll = output<void>();
  readonly toggleDrawer = output<'ALL' | 'BOARD'>();
  readonly closeDrawer = output<void>();
  readonly selectTab = output<'ALL' | 'BOARD'>();

  readonly drawerPrimaryItems = computed(() =>
    this.allNotifications().filter((n) => n.source !== 'BOARD'),
  );

  readonly drawerBoardItems = computed(() =>
    this.allNotifications().filter((n) => n.source === 'BOARD'),
  );

  readonly activeDrawerItems = computed(() =>
    this.drawerTab() === 'BOARD' ? this.drawerBoardItems() : this.allNotifications(),
  );
}
