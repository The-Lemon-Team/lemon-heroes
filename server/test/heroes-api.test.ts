import assert from 'node:assert/strict';
import test from 'node:test';
import { HeroesService } from '../src/heroes/heroes.service';
import { CardsService } from '../src/cards/cards.service';
import { HeroesBusService } from '../src/events/heroes-bus.service';
import { FeedProjectorService } from '../src/social/feed-projector.service';
import { SocialService } from '../src/social/social.service';
import { ShowcaseService } from '../src/showcase/showcase.service';
import { TowersService } from '../src/towers/towers.service';

function createOfflineDb() {
  return {
    query: async () => {
      throw new Error('DB offline in unit test');
    },
    ensureSchema: async () => false,
  } as any;
}

function createMockMediaSeasons() {
  const uploadedPrompts: Array<string | undefined> = [];
  return {
    uploadedPrompts,
    uploadMediaAttachment: async (input: any) => {
      uploadedPrompts.push(input.prompt);
      return {
        uploadedToHub: false,
        attachment: {
          url: `/api/media/local/${input.filename}`,
          thumbnailUrl: `/api/media/local/${input.filename}`,
          filename: input.filename,
          mimeType: input.mimeType || 'image/png',
          mediaAssetId: `media-${Date.now()}`,
        },
      };
    },
    uploadMediaBuffer: async (input: any) => {
      uploadedPrompts.push(input.prompt);
      return {
        uploadedToHub: false,
        attachment: {
          url: `/api/media/local/${input.filename}`,
          thumbnailUrl: `/api/media/local/${input.filename}`,
          filename: input.filename,
          mimeType: input.mimeType || 'image/png',
          mediaAssetId: `media-${Date.now()}`,
        },
      };
    },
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
    fetchHeroSeasonsFeed: async () => ({
      connected: false,
      total: 0,
      items: [],
    }),
  } as any;
}

function createMockBus() {
  return {
    publish: async () => undefined,
  } as any;
}

test('HeroesService supports listing, filtering, creating, updating, skills, and task matching', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);

  const fire = await heroesService.findAll({ tower: 'FIRE' });
  assert.ok(fire.some((h) => h.id === 'actor-professor'));

  const created = await heroesService.createHero({
    name: 'Неоновый Лис',
    handle: 'neon_fox',
    tower: 'AIR',
    category: 'CYBER',
  });
  assert.equal(created.handle, 'neon_fox');

  const skillRes = await heroesService.upsertSkill('neon_fox', {
    name: 'Визуальный сторителлинг',
    category: 'DESIGN',
    level: 5,
    tags: ['карточки', 'дизайн'],
    isPrimary: true,
  });
  assert.equal(skillRes.skills.length, 1);

  const matched = await heroesService.matchForTask({
    task: 'нужен визуальный сторителлинг и карточки',
    tower: 'AIR',
    limit: 5,
  });
  assert.ok(matched.some((m) => m.actor.id === created.id));
});

test('CardsService creates and filters collectible and decision cards', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);

  const initial = await cardsService.listCards({ heroId: 'actor-alisa' });
  assert.ok(initial.length >= 2);

  const created = await cardsService.createCard({
    heroId: 'actor-alisa',
    title: 'Алиса · Закат в Горах',
    cardType: 'DECISION',
    rarity: 'MYTHIC',
    era: 'mountain-calm',
    artworkUrl: 'https://example.com/alisa-mountains.png',
  });
  assert.equal(created.cardType, 'DECISION');
  assert.equal(created.rarity, 'MYTHIC');
});

test('SocialService creates posts, threaded replies, reactions, and hero relations', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const socialService = new SocialService(db, heroesService, mediaSeasons, createMockBus());

  const feed = await socialService.listFeed({ tower: 'EARTH' });
  assert.ok(feed.some((p) => p.heroId === 'actor-alisa'));

  const created = await socialService.createPost({
    heroId: 'actor-alisa',
    title: 'Новый вектор UI',
    text: 'Проверяем реактивную ленту героев #vector:hero-social',
    intent: 'showcase',
  });
  assert.equal(created.post.heroId, 'actor-alisa');

  const reply = await socialService.createPost({
    heroId: 'actor-yunosha',
    parentPostId: created.post.id,
    text: 'Поддерживаю из Башни Воздуха!',
    intent: 'support',
  });
  assert.equal(reply.post.parentPostId, created.post.id);

  const reacted = await socialService.toggleReaction(created.post.id, {
    reactorHeroId: 'actor-ansy',
    emoji: '🔥',
  });
  assert.equal(reacted.reacted, true);
  assert.equal(reacted.post.reactions[0]?.emoji, '🔥');

  const rel = await socialService.upsertRelation('actor-alisa', {
    targetHeroId: 'actor-ansy',
    relationType: 'ALLY',
    note: 'Дизайн и киберпанк',
  });
  assert.equal(rel.relationType, 'ALLY');

  const rels = await socialService.getRelations('actor-alisa');
  assert.ok(rels.outgoing.some((r) => r.targetHeroId === 'actor-ansy'));
});

test('ShowcaseService stores assets, updates slots, and sets avatars', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const socialService = new SocialService(db, heroesService, mediaSeasons, createMockBus());
  const showcaseService = new ShowcaseService(
    db,
    heroesService,
    mediaSeasons,
    cardsService,
    socialService,
  );

  const asset = await showcaseService.addAsset('actor-alisa', {
    slot: 'HERO_BANNER',
    intent: 'showcase',
    vectorTag: 'wet-clouds-ui',
    title: 'Alisa Banner',
    url: 'https://example.com/banner.png',
    isFeatured: true,
  });
  assert.equal(asset.slot, 'HERO_BANNER');

  const avatarRes = await showcaseService.setCharacterAvatar('actor-alisa', {
    showcaseAssetId: asset.id,
  });
  assert.equal(avatarRes.avatarImageUrl, 'https://example.com/banner.png');

  const showcase = await showcaseService.getShowcase('actor-alisa');
  assert.equal(showcase.actor.avatarImageUrl, 'https://example.com/banner.png');
  assert.ok(showcase.cards.length >= 2);

  // Edit title, description (caption), and prompt
  const edited = await showcaseService.updateAsset('actor-alisa', asset.id, {
    title: 'Обновлённый баннер',
    caption: 'Новое описание для витрины',
    prompt: 'Arcane wet clouds at twilight',
  });
  assert.equal(edited.title, 'Обновлённый баннер');
  assert.equal(edited.caption, 'Новое описание для витрины');
  assert.equal(edited.prompt, 'Arcane wet clouds at twilight');

  // Deleting an asset that is currently set as avatar clears avatarImageUrl
  const delRes = await showcaseService.deleteAsset('actor-alisa', asset.id);
  assert.equal(delRes.deleted, true);
  assert.equal(delRes.avatarCleared, true);
  assert.equal(delRes.nextAvatarImageUrl, null);
  const heroAfterDelete = await heroesService.findOne('actor-alisa');
  assert.equal(heroAfterDelete.avatarImageUrl, null);
});

test('TowersService, CardsService handle resolution, and HeroesService full update work offline', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const towersService = new TowersService(db, heroesService);

  const towers = await towersService.listTowers();
  assert.ok(towers.length >= 5);
  const earth = await towersService.getTower('earth');
  assert.equal(earth.tower.element, 'EARTH');
  const alisaAchievements = await towersService.listAchievements({ heroId: 'alisa_quantum' });
  assert.ok(alisaAchievements.length >= 1);

  const alisaCardsByHandle = await cardsService.listCards({ heroId: 'alisa_quantum' });
  assert.ok(alisaCardsByHandle.length >= 2);
  const ansyCards = await cardsService.listCards({ heroId: 'ansy_biz' });
  assert.equal(ansyCards[0]?.heroAvatarIcon, 'ansy');

  const updatedHero = await heroesService.updateHero('actor-baron', {
    name: 'Барон Обновлённый',
    paradoxPhilosophy: 'Новая философия вкуса',
    voicePitch: 0.85,
    voiceRate: 1.1,
  });
  assert.equal(updatedHero.name, 'Барон Обновлённый');
  assert.equal(updatedHero.paradoxPhilosophy, 'Новая философия вкуса');
  assert.equal(updatedHero.voicePitch, 0.85);
  assert.equal(updatedHero.voiceRate, 1.1);

  const cardFromMediaId = await cardsService.createCard({
    heroId: 'actor-baron',
    title: 'Baron Media Hub Card',
    mediaAssetId: 'hub-asset-42',
    prompt: 'Baron cyberpunk portrait',
  });
  assert.equal(cardFromMediaId.artworkUrl, '/api/media/hub-asset-42/file/full');
  assert.equal(cardFromMediaId.thumbnailUrl, '/api/media/hub-asset-42/file/thumb');
  assert.equal(cardFromMediaId.prompt, 'Baron cyberpunk portrait');

  const socialService = new SocialService(db, heroesService, mediaSeasons, createMockBus());
  const showcaseService = new ShowcaseService(db, heroesService, mediaSeasons, cardsService, socialService);
  const uploadedAsset = await showcaseService.addAsset('actor-baron', {
    slot: 'GALLERY',
    mimeType: 'image/webp',
    dataBase64: 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
    prompt: 'Pirate tavern sunset',
  });
  assert.ok(uploadedAsset.filename?.endsWith('.webp'));
  assert.ok(mediaSeasons.uploadedPrompts.includes('Pirate tavern sunset'));
});

test('Deleting showcase assets removes or prunes auto-announcements while keeping manual posts', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const bus = new HeroesBusService(db);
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

  try {
    // 1. Two single assets sharing a URL: deleting one must not remove the other's announcement
    const assetA = await showcaseService.addAsset('actor-ansy', {
      slot: 'HERO_BANNER',
      title: 'Анси · Студия над Cyber City',
      url: '/api/media/c9a31037-test/file/full',
      mediaAssetId: 'c9a31037-test',
    });
    const assetB = await showcaseService.addAsset('actor-ansy', {
      slot: 'GALLERY',
      title: 'Анси · Дубликат URL',
      url: '/api/media/c9a31037-test/file/full',
      mediaAssetId: 'c9a31037-test',
    });

    // Manual note referencing the same mediaAssetId must survive asset deletion
    const manualRes = await socialService.createPost({
      heroId: 'actor-ansy',
      title: 'Ручная заметка с картинкой',
      text: 'Оставляем эту заметку вручную.',
      mediaAssetIds: ['c9a31037-test'],
    });

    // Wait one microtask tick for async FeedProjectorService subscription
    await new Promise((r) => setTimeout(r, 20));

    let ansyFeed = await socialService.listFeed({ heroId: 'actor-ansy', limit: 50 });
    assert.ok(ansyFeed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Студия над Cyber City')));
    assert.ok(ansyFeed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Дубликат URL')));

    const delA = await showcaseService.deleteAsset('actor-ansy', assetA.id);
    assert.equal(delA.deleted, true);
    assert.equal(delA.removedPostsCount, 1);

    ansyFeed = await socialService.listFeed({ heroId: 'actor-ansy', limit: 50 });
    assert.equal(
      ansyFeed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Студия над Cyber City')),
      false,
    );
    assert.ok(ansyFeed.some((p) => p.eventKind === 'media_added' && p.title?.includes('Дубликат URL')));
    assert.ok(ansyFeed.some((p) => p.id === manualRes.post.id));

    await showcaseService.deleteAsset('actor-ansy', assetB.id);

    // 2. Batch upload of 2 assets: deleting 1 prunes the post, deleting the 2nd removes it
    const batch = await showcaseService.addAssetsBatch('actor-ansy', {
      items: [
        {
          slot: 'GALLERY',
          title: 'Batch One',
          url: '/api/media/batch-1/file/full',
          mediaAssetId: 'batch-1',
        },
        {
          slot: 'GALLERY',
          title: 'Batch Two',
          url: '/api/media/batch-2/file/full',
          mediaAssetId: 'batch-2',
        },
      ],
    });
    await new Promise((r) => setTimeout(r, 20));

    ansyFeed = await socialService.listFeed({ heroId: 'actor-ansy', limit: 50 });
    const batchPostBefore = ansyFeed.find(
      (p) => p.eventKind === 'media_added' && p.mediaAttachments.length === 2,
    );
    assert.ok(batchPostBefore);

    const delBatch1 = await showcaseService.deleteAsset('actor-ansy', batch.assets[0].id);
    assert.equal(delBatch1.removedPostsCount, 0);
    assert.equal(delBatch1.updatedPostsCount, 1);

    ansyFeed = await socialService.listFeed({ heroId: 'actor-ansy', limit: 50 });
    const batchPostMid = ansyFeed.find((p) => p.id === batchPostBefore.id);
    assert.ok(batchPostMid);
    assert.equal(batchPostMid.mediaAttachments.length, 1);
    assert.equal(batchPostMid.mediaAttachments[0]?.mediaAssetId, 'batch-2');

    const delBatch2 = await showcaseService.deleteAsset('actor-ansy', batch.assets[1].id);
    assert.equal(delBatch2.removedPostsCount, 1);

    ansyFeed = await socialService.listFeed({ heroId: 'actor-ansy', limit: 50 });
    assert.equal(
      ansyFeed.some((p) => p.id === batchPostBefore.id),
      false,
    );
  } finally {
    projector.onModuleDestroy();
  }
});
