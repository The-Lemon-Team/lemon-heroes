import assert from 'node:assert/strict';
import test from 'node:test';
import { HeroesService } from '../src/heroes/heroes.service';
import { CardsService } from '../src/cards/cards.service';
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
  return {
    uploadMediaAttachment: async (input: any) => ({
      uploadedToHub: false,
      attachment: {
        url: `/api/media/local/${input.filename}`,
        thumbnailUrl: `/api/media/local/${input.filename}`,
        filename: input.filename,
        mimeType: input.mimeType || 'image/png',
        mediaAssetId: `media-${Date.now()}`,
      },
    }),
    uploadMediaBuffer: async (input: any) => ({
      uploadedToHub: false,
      attachment: {
        url: `/api/media/local/${input.filename}`,
        thumbnailUrl: `/api/media/local/${input.filename}`,
        filename: input.filename,
        mimeType: input.mimeType || 'image/png',
        mediaAssetId: `media-${Date.now()}`,
      },
    }),
    queryHeroMediaHubAssets: async () => [],
    resolveMediaHubAttachments: async () => [],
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
});
