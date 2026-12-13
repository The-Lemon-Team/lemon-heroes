import assert from 'node:assert/strict';
import test from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { EconomyService } from '../src/economy/economy.service';

const MOCK_ACCOUNTS = [
  {
    id: 'acc:char:actor-alisa',
    ownerType: 'CHARACTER',
    ownerId: 'actor-alisa',
    displayName: 'Алиса',
    towerElement: 'EARTH',
    balances: { AP: 3425, GAP: 405 },
  },
  {
    id: 'acc:emitter',
    ownerType: 'EMITTER',
    ownerId: 'genesis-emitter',
    displayName: 'Казна Главного Эмитента',
    towerElement: 'GENESIS',
    balances: { FP: 1000, AP: 100, GAP: 1250 },
  },
  {
    id: 'acc:tower:FIRE',
    ownerType: 'TOWER',
    ownerId: 'FIRE',
    displayName: 'Казна Башни Огня',
    towerElement: 'FIRE',
    balances: { GAP: 500, AP: 5900 },
  },
  {
    id: 'acc:tower:AIR',
    ownerType: 'TOWER',
    ownerId: 'AIR',
    displayName: 'Казна Башни Воздуха',
    towerElement: 'AIR',
    balances: { GAP: 750, AP: 500 },
  },
  {
    id: 'acc:tower:EARTH',
    ownerType: 'TOWER',
    ownerId: 'EARTH',
    displayName: 'Казна Башни Земли',
    towerElement: 'EARTH',
    balances: { AP: 300 },
  },
  {
    id: 'acc:tower:WATER',
    ownerType: 'TOWER',
    ownerId: 'WATER',
    displayName: 'Казна Башни Воды',
    towerElement: 'WATER',
    balances: {},
  },
];

test('EconomyService maps tower and emitter accounts, ignores characters, and caches results', async () => {
  let fetchCalls = 0;
  const service = new EconomyService({
    baseUrl: 'http://economy.test:3020',
    cacheTtlMs: 60_000,
    fetchImpl: (async (url: string | URL | Request) => {
      fetchCalls += 1;
      assert.equal(String(url), 'http://economy.test:3020/api/economy/accounts');
      return new Response(JSON.stringify(MOCK_ACCOUNTS), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch,
  });

  const all = await service.listTowerBalances();
  assert.equal(fetchCalls, 1);
  assert.equal(all.available, true);
  assert.equal(all.items.length, 5);
  assert.deepEqual(
    all.items.map((i) => i.towerElement),
    ['GENESIS', 'EARTH', 'WATER', 'FIRE', 'AIR'],
  );

  const genesis = all.items[0];
  assert.equal(genesis.ownerType, 'EMITTER');
  assert.equal(genesis.accountId, 'acc:emitter');
  assert.deepEqual(genesis.balances, { FP: 1000, AP: 100, GAP: 1250 });

  const fire = await service.getTowerBalance('fire');
  assert.equal(fetchCalls, 1); // Served from cache
  assert.equal(fire.towerElement, 'FIRE');
  assert.deepEqual(fire.balances, { GAP: 500, AP: 5900 });

  const water = await service.getTowerBalance('WATER');
  assert.deepEqual(water.balances, {});
  assert.equal(water.available, true);

  // Explicit refresh bypasses cache
  await service.getTowerBalance('earth', { refresh: true });
  assert.equal(fetchCalls, 2);
});

test('EconomyService degrades gracefully when Lemon Economy is unreachable and validates unknown towers', async () => {
  const service = new EconomyService({
    baseUrl: 'http://offline.test:3020',
    fetchImpl: (async () => {
      throw new Error('ECONNREFUSED');
    }) as typeof fetch,
  });

  const all = await service.listTowerBalances();
  assert.equal(all.available, false);
  assert.equal(all.updatedAt, null);
  assert.equal(all.items.length, 5);
  assert.ok(all.items.every((item) => item.available === false));

  const fire = await service.getTowerBalance('fire');
  assert.equal(fire.available, false);
  assert.deepEqual(fire.balances, {});

  await assert.rejects(() => service.getTowerBalance('unknown-tower'), NotFoundException);
});
