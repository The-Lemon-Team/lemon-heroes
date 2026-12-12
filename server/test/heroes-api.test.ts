import assert from 'node:assert/strict';
import test from 'node:test';
import { HeroesService } from '../src/heroes/heroes.service';
import { CardsService } from '../src/cards/cards.service';
import { PortfolioService } from '../src/portfolio/portfolio.service';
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
    deleteMediaHubAsset: async () => true,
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

test('CardsService creates and filters lore story cards with legendarity', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);

  const initial = await cardsService.listCards({ era: 'cyberpunk' });
  assert.ok(initial.some((c) => c.id === 'card-easy-cyberpunk-warrior'));
  assert.ok(initial.some((c) => c.id === 'card-billionaire-cyberpunk-jackpot'));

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

test('PortfolioService links works to multiple skills, supports Yunosha compositions, and CRUD', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const portfolioService = new PortfolioService(db, heroesService, mediaSeasons);

  const yunoshaComp = await portfolioService.listPortfolio({
    heroId: 'yunosha_vibe',
    skillId: 'visual-composition-alchemy',
  });
  assert.equal(yunoshaComp.length, 4);
  assert.ok(yunoshaComp.some((w) => w.title === 'Колоссальная голова'));
  assert.ok(yunoshaComp.some((w) => w.title === 'Рынок' && w.skillIds.length >= 2));

  const synergyWorks = await portfolioService.listPortfolio({
    heroId: 'actor-yunosha',
    synergyOnly: true,
  });
  assert.ok(synergyWorks.length >= 2);

  const created = await portfolioService.createPortfolioItem({
    heroId: 'actor-yunosha',
    title: 'Ночной квартал · Неон и музыка',
    skillIds: ['visual-composition-alchemy', 'thematic-post-alchemy'],
    assetIds: ['asset-1'],
    tags: ['ночь', 'неон'],
  });
  assert.equal(created.workType, 'SYNERGY');
  assert.deepEqual(created.skillIds, ['visual-composition-alchemy', 'thematic-post-alchemy']);

  const updated = await portfolioService.updatePortfolioItem(created.id, {
    isFeatured: true,
    tags: ['ночь', 'неон', 'избранное'],
  });
  assert.equal(updated.isFeatured, true);

  const deleted = await portfolioService.deletePortfolioItem(created.id);
  assert.equal(deleted.ok, true);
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
  const portfolioService = new PortfolioService(db, heroesService, mediaSeasons);
  const showcaseService = new ShowcaseService(
    db,
    heroesService,
    mediaSeasons,
    cardsService,
    socialService,
    undefined,
    portfolioService,
  );

  const asset = await showcaseService.addAsset('actor-alisa', {
    slot: 'HERO_BANNER',
    intent: 'showcase',
    vectorTag: 'wet-clouds-ui',
    title: 'Alisa Banner',
    url: 'https://example.com/banner.png',
  });
  assert.equal(asset.slot, 'HERO_BANNER');

  const avatarRes = await showcaseService.setCharacterAvatar('actor-alisa', {
    showcaseAssetId: asset.id,
  });
  assert.equal(avatarRes.avatarImageUrl, 'https://example.com/banner.png');

  const showcase = await showcaseService.getShowcase('actor-alisa');
  assert.equal(showcase.actor.avatarImageUrl, 'https://example.com/banner.png');
  assert.ok((showcase.portfolio ?? []).length >= 1);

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

  const easyCardsByHandle = await cardsService.listCards({ heroId: 'easy_coder' });
  assert.ok(easyCardsByHandle.some((c) => c.id === 'card-easy-cyberpunk-warrior'));
  const billionaireCards = await cardsService.listCards({ heroId: 'billionaire' });
  assert.equal(billionaireCards[0]?.heroAvatarIcon, 'billionaire');

  const updatedHero = await heroesService.updateHero('actor-baron', {
    name: 'Барон Обновлённый',
    paradoxPhilosophy: 'Новая философия вкуса',
    sampleVoices: {
      phrases: [
        { id: 'p1', kind: 'paradox', text: 'Щедрость начинается с трезвого расчёта.' },
        { id: 'p2', kind: 'quote', text: 'Стейк и договор любят спокойный огонь.' },
      ],
    },
  });
  assert.equal(updatedHero.name, 'Барон Обновлённый');
  assert.equal(updatedHero.paradoxPhilosophy, 'Новая философия вкуса');
  assert.equal(updatedHero.sampleVoices.phrases?.length, 2);
  assert.equal(updatedHero.guildRank, 'MASTER');

  // Non-master cannot change guildRank; Master/Admin can change guildRank with chronology comment
  await assert.rejects(
    () =>
      heroesService.updateHero(
        'actor-easy',
        { guildRank: 'ADEPT', rankComment: 'Попытка без прав' },
        { profileId: 'non-master-profile', isAdmin: false },
      ),
    /Мастер башни/i,
  );
  const promotedEasy = await heroesService.updateHero(
    'actor-easy',
    { guildRank: 'ADEPT', rankComment: 'Успешно закрыла первые задачи Башни Воздуха' },
    { isAdmin: true },
  );
  assert.equal(promotedEasy.guildRank, 'ADEPT');
  assert.equal(promotedEasy.rankLabel, 'Адепт');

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
  const projector = new FeedProjectorService(createMockBus(), socialService);
  await (projector as any).handleEnvelope({
    eventId: 'ev-rank-1',
    seq: 1,
    topic: 'heroes.hero.rank_changed',
    projectSlug: 'lemon-heroes',
    domain: 'hero',
    event: 'rank_changed',
    sourceApp: 'lemon-heroes',
    timestamp: new Date().toISOString(),
    payload: {
      heroId: 'actor-easy',
      name: 'Easy (Изи)',
      tower: 'AIR',
      fromRank: 'INITIATE',
      toRank: 'ADEPT',
      fromRankLabel: 'Начинающий',
      toRankLabel: 'Адепт',
      comment: 'Разобрала контракты шины событий',
    },
  });
  const easyPathway = await socialService.getHeroPathway('actor-easy');
  assert.ok(
    easyPathway.some(
      (ev) => ev.eventType === 'RANK_CHANGED' && ev.description?.includes('Разобрала контракты шины событий'),
    ),
  );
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

test('SocialService.updatePost and deletePost support pinning, unpinning, and deleting posts from showcase', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const bus = new HeroesBusService(db);
  const socialService = new SocialService(db, heroesService, mediaSeasons, bus);
  const showcaseService = new ShowcaseService(
    db,
    heroesService,
    mediaSeasons,
    cardsService,
    socialService,
    bus,
  );

  const pinnedOlder = await socialService.createPost({
    heroId: 'actor-ansy',
    title: 'Закреплённый взгляд Анси',
    text: 'Базовый ориентир для тестов закрепления.',
    isPinned: true,
  });

  await new Promise((resolve) => setTimeout(resolve, 5));

  const created = await socialService.createPost({
    heroId: 'actor-ansy',
    title: 'Свежий пост Анси',
    text: 'Проверяем порядок и закрепление.',
    isPinned: false,
  });

  // Retired seed news is absent and pinned post comes before newer unpinned posts
  let showcase = await showcaseService.getShowcase('actor-ansy');
  assert.equal(
    showcase.views.some((v) => v.id === 'seed-post-ansy-cyber-city'),
    false,
  );
  assert.equal(showcase.views[0]?.id, pinnedOlder.post.id);
  assert.equal(showcase.views[0]?.isPinnedToHero, true);

  // Unpinning the older post moves the newer post ahead of it
  const unpinned = await socialService.updatePost(pinnedOlder.post.id, { isPinned: false });
  assert.equal(unpinned.isPinned, false);

  showcase = await showcaseService.getShowcase('actor-ansy');
  assert.equal(showcase.views[0]?.id, created.post.id);
  assert.equal(
    showcase.views.find((v) => v.id === pinnedOlder.post.id)?.isPinnedToHero,
    false,
  );

  // Pinning the new post keeps it on top
  const pinnedNew = await socialService.updatePost(created.post.id, { isPinned: true });
  assert.equal(pinnedNew.isPinned, true);

  // Deleting the post removes it without deleting hero cards
  const delPost = await socialService.deletePost(pinnedOlder.post.id);
  assert.deepEqual(delPost, { deleted: true, id: pinnedOlder.post.id });

  showcase = await showcaseService.getShowcase('actor-ansy');
  assert.equal(
    showcase.views.some((v) => v.id === pinnedOlder.post.id),
    false,
  );
  assert.equal(showcase.actor.id, 'actor-ansy');

  await assert.rejects(() => socialService.deletePost(pinnedOlder.post.id), /не найден/i);
  await assert.rejects(() => socialService.updatePost('missing-post-id', { isPinned: true }), /не найден/i);
});

test('ShowcaseService.deleteAsset deletes Media Hub assets and persists tombstones across restarts', async () => {
  const deletedRows = new Set<string>();
  const hubItems = [
    {
      id: 'ansy-main',
      title: 'Анси · Главная картина',
      url: '/api/media/ansy-main/file/full',
      thumbnailUrl: '/api/media/ansy-main/file/thumb',
      filename: 'ansy-main.webp',
      mimeType: 'image/webp',
      tags: ['character:actor-ansy', 'slot:gallery'],
      visibility: 'PUBLIC',
      isFavorite: true,
      usageCount: 0,
      createdAt: '2026-12-10T19:00:00.000Z',
    },
    {
      id: 'ansy-extra-hub',
      title: 'Лишний баннер',
      url: '/api/media/ansy-extra-hub/file/full',
      thumbnailUrl: '/api/media/ansy-extra-hub/file/thumb',
      filename: 'extra.webp',
      mimeType: 'image/webp',
      tags: ['character:actor-ansy', 'slot:hero_banner'],
      visibility: 'PUBLIC',
      isFavorite: false,
      usageCount: 0,
      createdAt: '2026-12-10T19:01:00.000Z',
    },
  ];
  const deletedInHub: string[] = [];

  const db = {
    ensureSchema: async () => true,
    query: async (sql: string, params: unknown[] = []) => {
      if (sql.includes('FROM hero_deleted_hub_assets')) {
        const heroId = String(params[0] || '');
        const rows = Array.from(deletedRows)
          .filter((k) => k.startsWith(`${heroId}:`))
          .map((k) => ({ mediaAssetId: k.slice(heroId.length + 1) }));
        return { rows };
      }
      if (sql.includes('INSERT INTO hero_deleted_hub_assets')) {
        deletedRows.add(`${params[0]}:${params[1]}`);
        return { rows: [] };
      }
      if (sql.includes('DELETE FROM hero_deleted_hub_assets')) {
        deletedRows.delete(`${params[0]}:${params[1]}`);
        return { rows: [] };
      }
      throw new Error('Other tables offline in unit test');
    },
  } as any;

  const heroesService = new HeroesService(db);
  const mediaSeasons = {
    ...createMockMediaSeasons(),
    queryHeroMediaHubAssets: async () => hubItems.filter((item) => !deletedInHub.includes(item.id)),
    deleteMediaHubAsset: async (id: string) => {
      deletedInHub.push(id);
      return true;
    },
  } as any;
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const bus = new HeroesBusService(db);
  const socialService = new SocialService(db, heroesService, mediaSeasons, bus);

  const firstInstance = new ShowcaseService(db, heroesService, mediaSeasons, cardsService, socialService, bus);
  const before = await firstInstance.getShowcase('actor-ansy');
  assert.equal(before.assets.length, 2);

  const delRes = await firstInstance.deleteAsset('actor-ansy', 'hub-ansy-extra-hub');
  assert.equal(delRes.deleted, true);
  assert.deepEqual(deletedInHub, ['ansy-extra-hub']);

  // New ShowcaseService instance (simulating server restart) must still exclude the deleted asset
  const secondInstance = new ShowcaseService(db, heroesService, mediaSeasons, cardsService, socialService, bus);
  const afterRestart = await secondInstance.getShowcase('actor-ansy');
  assert.equal(afterRestart.assets.length, 1);
  assert.equal(afterRestart.assets[0]?.mediaAssetId, 'ansy-main');
});

test('ShowcaseService.listStudioPromptsPage paginates results with total and hasMore', async () => {
  const db = createOfflineDb();
  const heroesService = new HeroesService(db);
  const mediaSeasons = createMockMediaSeasons();
  const cardsService = new CardsService(db, heroesService, mediaSeasons);
  const socialService = new SocialService(db, heroesService, mediaSeasons, createMockBus());
  const portfolioService = new PortfolioService(db, heroesService, mediaSeasons);
  const showcaseService = new ShowcaseService(
    db,
    heroesService,
    mediaSeasons,
    cardsService,
    socialService,
    undefined,
    portfolioService,
  );

  const page1 = await showcaseService.listStudioPromptsPage({ limit: 5, offset: 0 });
  assert.equal(page1.limit, 5);
  assert.equal(page1.offset, 0);
  assert.equal(page1.items.length, 5);
  assert.ok(page1.total > 10);
  assert.equal(page1.hasMore, true);

  const page2 = await showcaseService.listStudioPromptsPage({ limit: 5, offset: 5 });
  assert.equal(page2.items.length, 5);
  assert.notEqual(page2.items[0].id, page1.items[0].id);

  const lastOffset = Math.max(0, page1.total - 2);
  const tail = await showcaseService.listStudioPromptsPage({ limit: 5, offset: lastOffset });
  assert.equal(tail.items.length, page1.total - lastOffset);
  assert.equal(tail.hasMore, false);
});
