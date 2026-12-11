import assert from 'node:assert/strict';
import test from 'node:test';
import { MediaProxyCache } from '../src/media/media-proxy-cache.helper';

test('MediaProxyCache caches small entries, enforces LRU/byte limits, and matches ETags', async () => {
  const cache = new MediaProxyCache({
    maxEntries: 2,
    maxTotalBytes: 20,
    maxEntryBytes: 12,
    ttlMs: 5000,
  });

  // Rejects oversized entry
  assert.equal(
    cache.set('too-big', { status: 200, body: Buffer.alloc(13, 1), headers: {} }, 1000),
    false,
  );
  assert.equal(cache.size, 0);

  // Stores within limits and generates deterministic ETag
  assert.equal(
    cache.set('a', { status: 200, body: Buffer.from('1234567890'), headers: { 'content-type': 'image/webp' } }, 1000),
    true,
  );
  assert.equal(
    cache.set('b', { status: 200, body: Buffer.from('abcdefghij'), headers: { 'content-type': 'image/webp' } }, 1001),
    true,
  );
  assert.equal(cache.size, 2);
  assert.equal(cache.bytes, 20);

  // Refresh 'a' so 'b' becomes LRU, then insert 'c' -> 'b' evicted
  const aEntry = cache.get('a', 1002);
  assert.ok(aEntry);
  assert.equal(cache.matchesIfNoneMatch(aEntry.etag, aEntry.etag), true);
  assert.equal(cache.matchesIfNoneMatch(`W/${aEntry.etag}`, aEntry.etag), true);
  assert.equal(cache.matchesIfNoneMatch('"other"', aEntry.etag), false);

  assert.equal(
    cache.set('c', { status: 200, body: Buffer.from('xyz'), headers: {} }, 1003),
    true,
  );
  assert.equal(cache.get('b', 1004), null);
  assert.ok(cache.get('a', 1004));
  assert.ok(cache.get('c', 1004));

  // TTL expiry
  assert.equal(cache.get('a', 7000), null);

  // Coalescing shares one in-flight call
  let calls = 0;
  const loader = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return {
      status: 200,
      body: Buffer.from('ok'),
      headers: {},
      etag: '"ok"',
      cachedAt: 1000,
    };
  };
  const [r1, r2] = await Promise.all([cache.coalesce('k', loader), cache.coalesce('k', loader)]);
  assert.equal(calls, 1);
  assert.equal(r1?.etag, '"ok"');
  assert.equal(r2?.etag, '"ok"');
});
