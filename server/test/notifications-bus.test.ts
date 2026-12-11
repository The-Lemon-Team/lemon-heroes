import assert from 'node:assert/strict';
import test from 'node:test';
import { NativeNotificationsProvider } from '../src/notifications/native-notifications.provider';
import { NotificationsService } from '../src/notifications/notifications.service';

function createOfflineDb() {
  return {
    query: async () => {
      throw new Error('DB offline in unit test');
    },
    ensureSchema: async () => false,
  } as any;
}

test('NotificationsService prioritizes NATIVE (1) before BOARD (2) and survives board failure', async () => {
  const nativeProvider = new NativeNotificationsProvider(createOfflineDb());
  const mockBoardProvider = {
    source: 'BOARD' as const,
    priority: 2,
    boardSlug: 'lemon-heroes-notifications',
    boardWebUrl: 'http://localhost:4260/boards/lemon-heroes-notifications',
    listNotifications: async () => [
      {
        id: 'board:note-1',
        source: 'BOARD' as const,
        priority: 2,
        title: 'Board хронология',
        message: 'Заметка из доски',
        dateKey: '2026-12-11',
        createdAt: '2026-12-11T10:00:00.000Z',
      },
    ],
  } as any;

  const service = new NotificationsService(nativeProvider, mockBoardProvider);
  const feed = await service.listFeed();

  assert.ok(feed.primaryCount >= 1);
  assert.equal(feed.boardCount, 1);
  assert.equal(feed.items[0].source, 'NATIVE');
  assert.equal(feed.items[0].priority, 1);
  assert.ok(feed.items.some((i) => i.id === 'notif-cyberpunk-avatars-2026-12'));
  assert.equal(feed.items[feed.items.length - 1].source, 'BOARD');
  assert.equal(feed.items[feed.items.length - 1].priority, 2);

  // Degrades gracefully if Board provider throws
  mockBoardProvider.listNotifications = async () => {
    throw new Error('Board offline');
  };
  const fallbackFeed = await service.listFeed();
  assert.ok(fallbackFeed.primaryCount >= 1);
  assert.equal(fallbackFeed.boardCount, 0);
});
