import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTORS_SEED,
  buildHeroAvatarSvgMarkup,
  filterHeroCards,
  getRealHeroAvatarVersion,
  HeroesApiClient,
  matchHeroesForTask,
  registerRealHeroAvatar,
  registerRealHeroAvatars,
  resolveHeroAvatarImageUrl,
  subscribeRealHeroAvatars,
} from '../src';

test('ACTORS_SEED contains canonical heroes with skills', () => {
  assert.ok(ACTORS_SEED.length >= 24);
  const alisa = ACTORS_SEED.find((a) => a.id === 'actor-alisa');
  assert.ok(alisa);
  assert.ok((alisa.skills ?? []).length > 0);
});

test('filterHeroCards filters by tower and search', () => {
  const fire = filterHeroCards(ACTORS_SEED, { tower: 'FIRE' });
  assert.ok(fire.some((a) => a.id === 'actor-professor' || a.id === 'actor-ansy'));
  const bySearch = filterHeroCards(ACTORS_SEED, { search: 'cyber city' });
  assert.ok(bySearch.some((a) => a.id === 'actor-ansy'));
});

test('matchHeroesForTask ranks heroes for engineering/tower tasks', () => {
  const matches = matchHeroesForTask(ACTORS_SEED, {
    task: 'архитектура башни огня и экономический учёт',
    tower: 'FIRE',
    limit: 3,
  });
  assert.ok(matches.length > 0);
  assert.ok(matches[0].fitPercent > 0);
});

test('resolveHeroAvatarImageUrl resolves canonical Alisa avatar and SVG fallback', () => {
  const url = resolveHeroAvatarImageUrl({ avatar: 'alisa', heroesBaseUrl: 'http://localhost:3050' });
  assert.equal(url, 'http://localhost:3050/avatars/alisa.png');
  const svg = buildHeroAvatarSvgMarkup('zeus');
  assert.ok(svg.includes('<svg'));
});

test('registerRealHeroAvatars notifies subscribers and resolves actor-/icon aliases without mistaking icon keys for URLs', () => {
  const events: number[] = [];
  const unsubscribe = subscribeRealHeroAvatars(() => events.push(getRealHeroAvatarVersion()));
  try {
    registerRealHeroAvatars([
      { id: 'actor-ansy', avatarIcon: 'ansy', avatarImageUrl: '/api/media/ansy-test/file/full' },
    ]);
    assert.equal(events.length, 1);
    assert.equal(
      resolveHeroAvatarImageUrl({ avatar: 'ansy' }),
      '/api/media/ansy-test/file/full',
    );
    assert.equal(
      resolveHeroAvatarImageUrl({ avatar: 'actor-ansy', imageUrl: 'ansy' }),
      '/api/media/ansy-test/file/full',
    );
    // Re-registering identical entry does not emit duplicate notifications
    registerRealHeroAvatars([
      { id: 'actor-ansy', avatarIcon: 'ansy', avatarImageUrl: '/api/media/ansy-test/file/full' },
    ]);
    assert.equal(events.length, 1);
  } finally {
    unsubscribe();
    registerRealHeroAvatar('actor-ansy', null);
    registerRealHeroAvatar('ansy', null);
  }
});

test('HeroesApiClient falls back cleanly to ACTORS_SEED when server is offline', async () => {
  const client = new HeroesApiClient({ baseUrl: 'http://127.0.0.1:59999/api', timeoutMs: 200 });
  const heroes = await client.listHeroes({ tower: 'EARTH' });
  assert.ok(heroes.length > 0);
  const alisa = await client.getHero('alisa_quantum');
  assert.equal(alisa?.id, 'actor-alisa');
});
