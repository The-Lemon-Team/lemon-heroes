import { BadRequestException, Injectable } from '@nestjs/common';
import type { HeroNotificationDto, NotificationsFeedResponseDto } from '@lemon/heroes-sdk';
import { BoardNotificationsProvider } from './board-notifications.provider';
import { NativeNotificationsProvider } from './native-notifications.provider';
import type { NotificationProvider } from './notification-bus.interface';
import type { CreateNotificationDto } from './notifications.dto';

/**
 * Unified backend Notification Bus aggregating registered providers in priority order:
 *   1. Native project notifications (primary)
 *   2. Board chronology notes from `lemon-boards` (secondary integration)
 */
@Injectable()
export class NotificationsService {
  private readonly providers: NotificationProvider[];

  constructor(
    private readonly nativeProvider: NativeNotificationsProvider,
    private readonly boardProvider: BoardNotificationsProvider,
  ) {
    this.providers = [this.nativeProvider, this.boardProvider].sort(
      (a, b) => a.priority - b.priority,
    );
  }

  async listFeed(opts: { includeBoard?: boolean; limit?: number } = {}): Promise<NotificationsFeedResponseDto> {
    const includeBoard = opts.includeBoard !== false;
    const limit = opts.limit ?? 30;
    const activeProviders = includeBoard
      ? this.providers
      : this.providers.filter((p) => p.source !== 'BOARD');

    const batches = await Promise.all(
      activeProviders.map((provider) =>
        provider.listNotifications(limit).catch(() => [] as HeroNotificationDto[]),
      ),
    );

    const nowMs = Date.now();
    const items = batches
      .flat()
      .filter((item) => !item.expiresAt || Date.parse(item.expiresAt) > nowMs)
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      })
      .slice(0, limit);

    return {
      items,
      primaryCount: items.filter((i) => i.source === 'NATIVE').length,
      boardCount: items.filter((i) => i.source === 'BOARD').length,
      boardSlug: this.boardProvider.boardSlug,
      boardUrl: this.boardProvider.boardWebUrl,
    };
  }

  async create(dto: CreateNotificationDto): Promise<HeroNotificationDto> {
    if (!dto?.title?.trim() || !dto?.message?.trim()) {
      throw new BadRequestException('Поля title и message обязательны для нотификации.');
    }
    let boardRef: { boardSlug?: string | null; boardNoteId?: string | null } | undefined;
    if (dto.mirrorToBoard !== false) {
      const mirrored = await this.boardProvider.publishNotificationNote({
        title: dto.title,
        message: dto.message,
        emoji: dto.emoji,
        actorId: dto.actorId,
        coActorId: dto.coActorId,
        coActorName: dto.coActorName,
        ctaLabel: dto.ctaLabel,
        ctaUrl: dto.ctaUrl,
        isPinned: dto.isPinned,
        tags: dto.tags,
      });
      if (mirrored) boardRef = mirrored;
    }
    return this.nativeProvider.createNotification(dto, boardRef);
  }
}
