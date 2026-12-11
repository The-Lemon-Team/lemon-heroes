import type { HeroNotificationDto, NotificationSourceKind } from '@lemon/heroes-sdk';

/**
 * Common Notification Bus provider contract.
 * Providers are queried and merged in ascending `priority` order:
 *   1 = primary native project notifications
 *   2 = secondary Board chronology integration (`lemon-boards`)
 */
export interface NotificationProvider {
  readonly source: NotificationSourceKind;
  readonly priority: number;
  listNotifications(limit?: number): Promise<HeroNotificationDto[]>;
}
