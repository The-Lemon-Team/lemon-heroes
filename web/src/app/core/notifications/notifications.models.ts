import type { HeroNotificationDto, NotificationSourceKind } from '@lemon/heroes-sdk';

/**
 * Common frontend Notification Bus provider contract.
 * Providers are merged by ascending `priority` (1 = primary project notifications,
 * 2 = secondary Board chronology integration, 3+ = local/ephemeral extensions).
 */
export interface NotificationBusProvider {
  readonly id: string;
  readonly source: NotificationSourceKind;
  readonly priority: number;
  fetchNotifications(): Promise<HeroNotificationDto[]>;
}
