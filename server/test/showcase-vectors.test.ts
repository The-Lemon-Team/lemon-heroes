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

function createHarness() {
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
  return { heroesService, showcaseService, socialService, projector };
}

test('buildDevelopmentVectors excludes long workConditions and ranks active tags first', async () => {
  const { heroesService, showcaseService, socialService, projector } = createHarness();

  try {
    // 0. Seeded hero with long workConditions (actor-ansy) must never expose WORK_CONDITION as hashtag vectors
    const ansyShowcase = await showcaseService.getShowcase('actor-ansy');
    assert.ok(ansyShowcase.actor.workConditions && ansyShowcase.actor.workConditions.length > 0);
    assert.equal(
      ansyShowcase.developmentVectors.some((v) => v.source === 'WORK_CONDITION'),
      false,
      'workConditions sentences must not appear as hashtag vectors',
    );

    // 1. Fresh hero with long workConditions and no tagged views/assets falls back to short affinities
    await heroesService.createHero({
      id: 'actor-vector-test',
      handle: 'vector_tester',
      name: 'Вектор Тест',
      title: 'Тестер векторов',
      quote: 'Короткие теги вместо простыней',
      affinities: ['fire', 'ui-ux', 'cyber-city'],
      workConditions: [
        'нужно собрать команду вокруг единой идеи, прояснить общий замысел и распределить роли между участниками',
      ],
    });

    const initial = await showcaseService.getShowcase('actor-vector-test');
    assert.equal(
      initial.developmentVectors.some((v) => v.source === 'WORK_CONDITION'),
      false,
    );
    assert.equal(initial.developmentVectors.length, 3);
    assert.ok(initial.developmentVectors.every((v) => v.source === 'AFFINITY'));

    // 2. Once vector-tagged views and assets exist, developmentVectors lists them sorted by count desc
    await socialService.createPost({
      heroId: 'actor-vector-test',
      postType: 'thought',
      text: 'Cyber city resident view',
      tags: ['vector:cyber-city-resident'],
      isPinned: true,
    });
    await showcaseService.addAsset('actor-vector-test', {
      slot: 'GALLERY',
      title: 'Signal one',
      url: '/api/media/sig-1/file/full',
      vectorTag: 'signal-presence',
    });
    await showcaseService.addAsset('actor-vector-test', {
      slot: 'GALLERY',
      title: 'Signal two',
      url: '/api/media/sig-2/file/full',
      vectorTag: 'signal-presence',
    });

    const updated = await showcaseService.getShowcase('actor-vector-test');
    assert.deepEqual(
      updated.developmentVectors.map((v) => ({
        tag: v.tag,
        source: v.source,
        total: v.notesCount + v.assetsCount,
      })),
      [
        { tag: 'signal-presence', source: 'ASSET', total: 2 },
        { tag: 'cyber-city-resident', source: 'NOTE', total: 1 },
      ],
    );
  } finally {
    projector.onModuleDestroy();
  }
});
