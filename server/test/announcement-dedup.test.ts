import assert from 'node:assert/strict';
import test from 'node:test';
import { CardsService } from '../src/cards/cards.service';
import { HeroesBusService } from '../src/events/heroes-bus.service';
import { HeroesService } from '../src/heroes/heroes.service';
import { ShowcaseService } from '../src/showcase/showcase.service';
import { FeedProjectorService } from '../src/social/feed-projector.service';
import { SocialService } from '../src/social/social.service';

function createOfflineDb() {
  return {
    query: async () => {
      throw new Error('DB offline in unit test');
    },
    ensureSchema: async () => false,
  } as any;
}

function createMockMediaSeasons() {
  return {
    uploadMediaAttachment: async (input: any) => ({
      uploadedToHub: false,
      attachment: {
        url: `/api/media/local/${input.filename}`,
        thumbnailUrl: `/api/media/local/${input.filename}`,
        filename: input.filename,
        mimeType: input.mimeType || 'image/png',
      },
    }),
    uploadMediaBuffer: async (input: any) => ({
      uploadedToHub: false,
      attachment: {
        url: `/api/media/local/${input.filename}`,
        thumbnailUrl: `/api/media/local/${input.filename}`,
        filename: input.filename,
        mimeType: input.mimeType || 'image/png',
      },
    }),
    queryHeroMediaHubAssets: async () => [],
    resolveMediaHubAttachments: async (ids: string[]) =>
      ids.map((id) => ({
        mediaAssetId: id,
        url: `/api/media/${id}/file/full`,
        thumbnailUrl: `/api/media/${id}/file/thumb`,
        filename: `${id}.webp`,
        mimeType: 'image/webp',
      })),
    syncHeroPostToSeasons: async (input: any) => ({
      synced: false,
      feedSlug: `character-${input.hero.id}`,
      externalId: `character-view:${input.hero.id}:${input.post.id}`,
    }),
    fetchHeroSeasonsFeed: async () => ({ connected: false, total: 0, items: [] }),
    updateMediaHubMetadata: async () => undefined,
  } as any;
}

function createTestHarness() {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const bus = new HeroesBusService(db);
  const cardsService = new CardsService(db, heroesService, mediaSeasons, bus);
  const socialService = new SocialService(db, heroesService, mediaSeasons, bus);
  const projector = new FeedProjectorService(bus, socialService);
  projector.onModuleInit();
  const showcaseService = new ShowcaseService(
    db,
    heroesService,
    mediaSeasons,
    cardsService,
    socialService,
    bus,
  );
  return { socialService, showcaseService, cardsService, projector };
}

test('Showcase asset + avatar_updated or card_created for the same media do not duplicate feed news', async () => {
  const { socialService, showcaseService, cardsService, projector } = createTestHarness();

  try {
    // 1. Showcase asset added, then promoted to avatar -> media_added is removed, only avatar_updated stays
    const avatarAsset = await showcaseService.addAsset('actor-alexey', {
      slot: 'GALLERY',
      title: 'Алексей (в халате) · Аватар (1:1)',
      caption: 'Уютный портрет с кружкой',
      prompt: 'Stylized 2D/3D portrait prompt that belongs in assets only',
      url: '/api/media/a6abe75b-test/file/full',
      thumbnailUrl: '/api/media/a6abe75b-test/file/thumb',
      mediaAssetId: 'a6abe75b-test',
    });
    await new Promise((r) => setTimeout(r, 20));

    let feed = await socialService.listFeed({ heroId: 'actor-alexey', limit: 50 });
    const initialMediaPost = feed.find(
      (p) => p.eventKind === 'media_added' && p.title?.includes('Аватар (1:1)'),
    );
    assert.ok(initialMediaPost);
    // Title must not duplicate the moodEmoji icon, and feed text must not leak raw generation prompts
    assert.equal(initialMediaPost.title?.startsWith('🖼️'), false);
    assert.equal(initialMediaPost.text.includes('Промпт:'), false);

    await showcaseService.setCharacterAvatar('actor-alexey', {
      showcaseAssetId: avatarAsset.id,
    });
    await new Promise((r) => setTimeout(r, 20));

    feed = await socialService.listFeed({ heroId: 'actor-alexey', limit: 50 });
    assert.equal(
      feed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Аватар (1:1)')),
      false,
    );
    assert.equal(feed.filter((p) => p.eventKind === 'avatar_updated').length, 1);

    // 2. Showcase asset added, then card created with same mediaAssetId -> only card_created stays
    await showcaseService.addAsset('actor-alexey', {
      slot: 'DECISION_CARD',
      title: 'Алексей · Архитектор Уюта (3:4)',
      url: '/api/media/153a4f18-test/file/full',
      thumbnailUrl: '/api/media/153a4f18-test/file/thumb',
      mediaAssetId: '153a4f18-test',
    });
    await cardsService.createCard({
      heroId: 'actor-alexey',
      title: 'Алексей · Архитектор Уюта',
      mediaAssetId: '153a4f18-test',
    });
    await new Promise((r) => setTimeout(r, 20));

    feed = await socialService.listFeed({ heroId: 'actor-alexey', limit: 50 });
    assert.equal(
      feed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Архитектор Уюта')),
      false,
    );
    assert.equal(
      feed.filter((p) => p.eventKind === 'card_created' && p.title?.includes('Архитектор Уюта')).length,
      1,
    );

    // 3. Reverse order: card created first, then showcase asset added with same mediaAssetId -> media_added suppressed
    await cardsService.createCard({
      heroId: 'actor-baron',
      title: 'Фон Барон · Реверс',
      mediaAssetId: 'baron-rev-1',
    });
    await new Promise((r) => setTimeout(r, 20));
    await showcaseService.addAsset('actor-baron', {
      slot: 'DECISION_CARD',
      title: 'Фон Барон · Реверс (3:4)',
      url: '/api/media/baron-rev-1/file/full',
      mediaAssetId: 'baron-rev-1',
    });
    await new Promise((r) => setTimeout(r, 20));

    const baronFeed = await socialService.listFeed({ heroId: 'actor-baron', limit: 50 });
    assert.equal(
      baronFeed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Фон Барон · Реверс')),
      false,
    );
    assert.equal(
      baronFeed.filter((p) => p.eventKind === 'card_created' && p.title?.includes('Фон Барон · Реверс')).length,
      1,
    );

    // 4. Reverse order for avatar: avatar_updated first, then showcase asset added with matching URL UUID
    await showcaseService.setCharacterAvatar('actor-ginny', {
      url: '/api/media/ginny-av-1/file/full',
    });
    await new Promise((r) => setTimeout(r, 20));
    await showcaseService.addAsset('actor-ginny', {
      slot: 'GALLERY',
      title: 'Джинни · Аватар (1:1)',
      url: '/api/media/ginny-av-1/file/full',
      thumbnailUrl: '/api/media/ginny-av-1/file/thumb',
      mediaAssetId: 'ginny-av-1',
    });
    await new Promise((r) => setTimeout(r, 20));

    const ginnyFeed = await socialService.listFeed({ heroId: 'actor-ginny', limit: 50 });
    assert.equal(ginnyFeed.filter((p) => p.eventKind === 'media_added').length, 0);
    assert.equal(ginnyFeed.filter((p) => p.eventKind === 'avatar_updated').length, 1);

    // 5. Batch upload of 2 items where 1 becomes a card prunes the batch post to the remaining 1 item
    await showcaseService.addAssetsBatch('actor-nick', {
      items: [
        {
          slot: 'GALLERY',
          title: 'Ник · Скриншот арены',
          url: '/api/media/nick-gal-1/file/full',
          mediaAssetId: 'nick-gal-1',
        },
        {
          slot: 'DECISION_CARD',
          title: 'Ник · Карточка 3:4',
          url: '/api/media/nick-card-1/file/full',
          mediaAssetId: 'nick-card-1',
        },
      ],
    });
    await new Promise((r) => setTimeout(r, 20));
    await cardsService.createCard({
      heroId: 'actor-nick',
      title: 'Ник · Карточка',
      mediaAssetId: 'nick-card-1',
    });
    await new Promise((r) => setTimeout(r, 20));

    const nickFeed = await socialService.listFeed({ heroId: 'actor-nick', limit: 50 });
    const nickMediaPost = nickFeed.find((p) => p.eventKind === 'media_added');
    assert.ok(nickMediaPost);
    assert.equal(nickMediaPost.mediaAttachments.length, 1);
    assert.equal(nickMediaPost.mediaAttachments[0]?.mediaAssetId, 'nick-gal-1');
    assert.equal(nickMediaPost.title?.startsWith('🖼️'), false);
    assert.equal(nickFeed.filter((p) => p.eventKind === 'card_created').length, 1);
  } finally {
    projector.onModuleDestroy();
  }
});

test('reconcileDuplicateAssetAnnouncements cleans up pre-existing duplicate media_added posts', async () => {
  const { socialService, projector } = createTestHarness();

  try {
    const memoryPosts: Map<string, any> = (socialService as any).memoryPosts;
    const ts = '2026-12-10T19:05:00.000Z';

    // Simulate legacy duplicate posts (as observed on alexey_bathrobe)
    memoryPosts.set('legacy-card', {
      id: 'legacy-card',
      heroId: 'actor-alexey',
      coHeroId: null,
      authorProfileId: null,
      parentPostId: null,
      postType: 'proposal',
      intent: 'showcase',
      eventKind: 'card_created',
      sourceApp: 'lemon-heroes',
      eventMeta: { cardId: 'card-1' },
      externalEventId: 'card:created:card-1',
      tower: null,
      title: 'Новая карточка героя: Алексей · Архитектор Уюта',
      text: 'Описание карточки',
      moodEmoji: '🃏',
      vectorTag: null,
      tags: ['hero-card', 'event:card_created'],
      mediaAttachments: [
        {
          mediaAssetId: '153a4f18-f4df-4b4b-aa95-c64b2e8055d1',
          url: '/api/media/153a4f18-f4df-4b4b-aa95-c64b2e8055d1/file/full',
          thumbnailUrl: '/api/media/153a4f18-f4df-4b4b-aa95-c64b2e8055d1/file/thumb',
        },
      ],
      cardId: 'card-1',
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: 'character-actor-alexey',
      seasonsSyncedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });
    memoryPosts.set('legacy-media-card', {
      id: 'legacy-media-card',
      heroId: 'actor-alexey',
      coHeroId: null,
      authorProfileId: null,
      parentPostId: null,
      postType: 'action',
      intent: 'showcase',
      eventKind: 'media_added',
      sourceApp: 'lemon-heroes',
      eventMeta: { count: 1, assetIds: ['sh-1'], mediaAssetIds: ['153a4f18-f4df-4b4b-aa95-c64b2e8055d1'] },
      externalEventId: 'showcase:asset:sh-1',
      tower: null,
      title: '🖼️ Алексей (в халате) добавил(а) ассет: Алексей · Архитектор Уюта (3:4)',
      text: 'Слот витрины: DECISION_CARD.',
      moodEmoji: '🖼️',
      vectorTag: null,
      tags: ['showcase-media', 'event:media_added'],
      mediaAttachments: [
        {
          mediaAssetId: '153a4f18-f4df-4b4b-aa95-c64b2e8055d1',
          url: '/api/media/153a4f18-f4df-4b4b-aa95-c64b2e8055d1/file/full',
          thumbnailUrl: '/api/media/153a4f18-f4df-4b4b-aa95-c64b2e8055d1/file/thumb',
        },
      ],
      cardId: null,
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: 'character-actor-alexey',
      seasonsSyncedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });
    memoryPosts.set('legacy-avatar', {
      id: 'legacy-avatar',
      heroId: 'actor-alexey',
      coHeroId: null,
      authorProfileId: null,
      parentPostId: null,
      postType: 'action',
      intent: 'showcase',
      eventKind: 'avatar_updated',
      sourceApp: 'lemon-heroes',
      eventMeta: { avatarImageUrl: '/api/media/a6abe75b-8b32-474f-90a6-3b12962bf4e6/file/full' },
      externalEventId: 'hero:avatar:actor-alexey:1',
      tower: null,
      title: 'Алексей (в халате): обновлён аватар',
      text: 'Новый аватар',
      moodEmoji: '🪪',
      vectorTag: null,
      tags: ['avatar-updated', 'event:avatar_updated'],
      mediaAttachments: [
        {
          // Intentionally omit mediaAssetId to verify URL UUID matching on historical posts
          url: '/api/media/a6abe75b-8b32-474f-90a6-3b12962bf4e6/file/full',
          thumbnailUrl: '/api/media/a6abe75b-8b32-474f-90a6-3b12962bf4e6/file/full',
        },
      ],
      cardId: null,
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: 'character-actor-alexey',
      seasonsSyncedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });
    memoryPosts.set('legacy-media-avatar', {
      id: 'legacy-media-avatar',
      heroId: 'actor-alexey',
      coHeroId: null,
      authorProfileId: null,
      parentPostId: null,
      postType: 'action',
      intent: 'showcase',
      eventKind: 'media_added',
      sourceApp: 'lemon-heroes',
      eventMeta: { count: 1, assetIds: ['sh-2'], mediaAssetIds: ['a6abe75b-8b32-474f-90a6-3b12962bf4e6'] },
      externalEventId: 'showcase:asset:sh-2',
      tower: null,
      title: '🖼️ Алексей (в халате) добавил(а) ассет: Аватар (1:1)',
      text: 'Слот витрины: GALLERY.',
      moodEmoji: '🖼️',
      vectorTag: null,
      tags: ['showcase-media', 'event:media_added'],
      mediaAttachments: [
        {
          mediaAssetId: 'a6abe75b-8b32-474f-90a6-3b12962bf4e6',
          url: '/api/media/a6abe75b-8b32-474f-90a6-3b12962bf4e6/file/full',
          thumbnailUrl: '/api/media/a6abe75b-8b32-474f-90a6-3b12962bf4e6/file/thumb',
        },
      ],
      cardId: null,
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: 'character-actor-alexey',
      seasonsSyncedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });
    memoryPosts.set('unrelated-gallery', {
      id: 'unrelated-gallery',
      heroId: 'actor-alexey',
      coHeroId: null,
      authorProfileId: null,
      parentPostId: null,
      postType: 'action',
      intent: 'showcase',
      eventKind: 'media_added',
      sourceApp: 'lemon-heroes',
      eventMeta: { count: 1, assetIds: ['sh-3'], mediaAssetIds: ['99999999-unrelated'] },
      externalEventId: 'showcase:asset:sh-3',
      tower: null,
      title: 'Алексей (в халате) добавил(а) ассет: Галерея',
      text: 'Слот витрины: GALLERY.',
      moodEmoji: '🖼️',
      vectorTag: null,
      tags: ['showcase-media', 'event:media_added'],
      mediaAttachments: [
        {
          mediaAssetId: '99999999-unrelated',
          url: '/api/media/99999999-unrelated/file/full',
        },
      ],
      cardId: null,
      isPinned: false,
      seasonsNoteId: null,
      seasonsFeedSlug: 'character-actor-alexey',
      seasonsSyncedAt: null,
      createdAt: ts,
      updatedAt: ts,
    });

    const res = await socialService.reconcileDuplicateAssetAnnouncements();
    assert.equal(res.removedPosts, 2);
    assert.equal(res.updatedPosts, 0);

    const feed = await socialService.listFeed({ heroId: 'actor-alexey', limit: 50 });
    assert.equal(feed.length, 3);
    assert.ok(feed.some((p) => p.id === 'legacy-card'));
    assert.ok(feed.some((p) => p.id === 'legacy-avatar'));
    assert.ok(feed.some((p) => p.id === 'unrelated-gallery'));
  } finally {
    projector.onModuleDestroy();
  }
});

test('CardsService includes Cyberpunk and Lemon Team starter collectible cards', async () => {
  const { cardsService, projector } = createTestHarness();
  try {
    const alexeyCards = await cardsService.listCards({ heroId: 'actor-alexey' });
    assert.ok(alexeyCards.some((c) => c.id === 'card-alexey-lemon-team' && c.era === 'lemon-team'));

    const coderCards = await cardsService.listCards({ heroId: 'actor-lemon-coder' });
    assert.ok(coderCards.some((c) => c.id === 'card-lemon-coder-reactive-stream' && c.era === 'lemon-team'));

    const agentCards = await cardsService.listCards({ heroId: 'actor-antigravity-agent' });
    assert.ok(agentCards.some((c) => c.id === 'card-antigravity-cyberpunk' && c.era === 'cyberpunk'));
  } finally {
    projector.onModuleDestroy();
  }
});
