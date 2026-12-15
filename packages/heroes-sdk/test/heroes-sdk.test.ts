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

test('ACTORS_SEED contains canonical heroes with skills and tower/genesis guildRank hierarchy', () => {
  assert.ok(ACTORS_SEED.length >= 25);
  const alisa = ACTORS_SEED.find((a) => a.id === 'actor-alisa');
  assert.ok(alisa);
  assert.ok((alisa.skills ?? []).length > 0);

  const gaea = ACTORS_SEED.find((a) => a.id === 'actor-gaea');
  assert.equal(gaea?.tower, 'EARTH');
  assert.equal(gaea?.guildRank, 'MASTER');

  const easy = ACTORS_SEED.find((a) => a.id === 'actor-easy');
  assert.equal(easy?.tower, 'AIR');
  assert.equal(easy?.guildRank, 'INITIATE');

  for (const masterId of [
    'actor-hades',
    'actor-gaea',
    'actor-poseidon',
    'actor-yunosha',
    'actor-professor',
    'actor-baron',
    'actor-zeus',
    'actor-starleader',
    'actor-lemon-coder',
    'actor-ansy',
    'actor-nick',
  ]) {
    const hero = ACTORS_SEED.find((a) => a.id === masterId);
    assert.equal(hero?.guildRank, 'MASTER', `${masterId} should be MASTER`);
    assert.equal(hero?.isLead, true, `${masterId} should have isLead=true`);
  }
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

  const ansyMatches = matchHeroesForTask(ACTORS_SEED, {
    task: 'сбор команды, назначение ролей, организация идеи и кейсы использования',
    tower: 'FIRE',
    limit: 3,
  });
  assert.ok(ansyMatches.some((m) => m.actor.id === 'actor-ansy'));

  const devs = filterHeroCards(ACTORS_SEED, { specialization: 'DEVELOPER' });
  assert.ok(devs.some((a) => a.id === 'actor-lemon-coder'));
  assert.ok(devs.some((a) => a.id === 'actor-berkhoven'));
  // Primary DEVELOPER ranks before secondary DEVELOPER (e.g., actor-professor has ARCHITECT primary + DEVELOPER secondary)
  const coderIdx = devs.findIndex((a) => a.id === 'actor-lemon-coder');
  const profIdx = devs.findIndex((a) => a.id === 'actor-professor');
  assert.ok(coderIdx !== -1 && profIdx !== -1 && coderIdx < profIdx);

  const advisors = filterHeroCards(ACTORS_SEED, { workMode: 'ADVISOR' });
  assert.ok(advisors.some((a) => a.id === 'actor-baron'));
  assert.ok(!advisors.some((a) => a.id === 'actor-lemon-coder'));
});

test('resolveHeroAvatarImageUrl resolves canonical Alisa avatar, thumb variant, signed URLs, and SVG fallback', () => {
  const fullUrl = resolveHeroAvatarImageUrl({ avatar: 'alisa', heroesBaseUrl: 'http://localhost:3050' });
  assert.equal(fullUrl, 'http://localhost:3050/api/media/64db271c-a6ed-4194-bc63-e9608bc330c2/file/full');

  const thumbUrl = resolveHeroAvatarImageUrl({
    avatar: 'alisa',
    heroesBaseUrl: 'http://localhost:3050',
    variant: 'thumb',
  });
  assert.equal(thumbUrl, 'http://localhost:3050/api/media/64db271c-a6ed-4194-bc63-e9608bc330c2/file/thumb');

  const signedUrl = resolveHeroAvatarImageUrl({
    imageUrl: '/api/media/private-id/file/full?exp=1800000000&sig=abc123',
    variant: 'thumb',
  });
  assert.equal(signedUrl, '/api/media/private-id/file/full?exp=1800000000&sig=abc123');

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

    // Non-canonical actor sharing another hero's avatarIcon must not overwrite canonical icon mapping
    registerRealHeroAvatars([
      { id: 'actor-okatsiya', avatarIcon: 'alisa', avatarImageUrl: '/api/media/okatsiya-test/file/full' },
    ]);
    assert.equal(
      resolveHeroAvatarImageUrl({ avatar: 'alisa' }),
      '/api/media/64db271c-a6ed-4194-bc63-e9608bc330c2/file/full',
    );
    assert.equal(
      resolveHeroAvatarImageUrl({ avatar: 'actor-okatsiya' }),
      '/api/media/okatsiya-test/file/full',
    );
  } finally {
    unsubscribe();
    registerRealHeroAvatar('actor-ansy', null);
    registerRealHeroAvatar('ansy', null);
    registerRealHeroAvatar('actor-okatsiya', null);
  }
});

test('HeroesApiClient falls back cleanly to ACTORS_SEED when server is offline', async () => {
  const client = new HeroesApiClient({ baseUrl: 'http://127.0.0.1:59999/api', timeoutMs: 200 });
  const heroes = await client.listHeroes({ tower: 'EARTH' });
  assert.ok(heroes.length > 0);
  const alisa = await client.getHero('alisa_quantum');
  assert.equal(alisa?.id, 'actor-alisa');
});
