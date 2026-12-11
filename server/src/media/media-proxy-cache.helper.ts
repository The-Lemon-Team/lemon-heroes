import * as crypto from 'node:crypto';

export interface CachedMediaEntry {
  status: number;
  body: Buffer;
  headers: Record<string, string>;
  etag: string;
  cachedAt: number;
}

export interface MediaProxyCacheOptions {
  maxEntries?: number;
  maxTotalBytes?: number;
  maxEntryBytes?: number;
  ttlMs?: number;
}

/**
 * Bounded in-memory LRU cache + in-flight request coalescing for small immutable
 * Media Hub proxy responses (e.g. avatar thumbnails), eliminating repeated LAN/Tailscale
 * roundtrips on hard reloads with browser cache disabled.
 */
export class MediaProxyCache {
  private readonly maxEntries: number;
  private readonly maxTotalBytes: number;
  private readonly maxEntryBytes: number;
  private readonly ttlMs: number;
  private readonly entries = new Map<string, CachedMediaEntry>();
  private readonly inFlight = new Map<string, Promise<CachedMediaEntry | null>>();
  private totalBytes = 0;

  constructor(options: MediaProxyCacheOptions = {}) {
    this.maxEntries = options.maxEntries ?? 200;
    this.maxTotalBytes = options.maxTotalBytes ?? 24 * 1024 * 1024;
    this.maxEntryBytes = options.maxEntryBytes ?? 512 * 1024;
    this.ttlMs = options.ttlMs ?? 10 * 60 * 1000;
  }

  get size(): number {
    return this.entries.size;
  }

  get bytes(): number {
    return this.totalBytes;
  }

  get(key: string, now = Date.now()): CachedMediaEntry | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (now - entry.cachedAt > this.ttlMs) {
      this.delete(key);
      return null;
    }
    // Refresh LRU recency
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry;
  }

  set(key: string, entry: Omit<CachedMediaEntry, 'etag' | 'cachedAt'> & { etag?: string }, now = Date.now()): boolean {
    if (entry.body.byteLength > this.maxEntryBytes) {
      return false;
    }
    this.delete(key);

    const etag =
      entry.etag ||
      `"lh-${crypto.createHash('sha1').update(entry.body).digest('hex').slice(0, 16)}"`;
    const record: CachedMediaEntry = {
      status: entry.status,
      body: entry.body,
      headers: { ...entry.headers, etag },
      etag,
      cachedAt: now,
    };

    while (
      this.entries.size >= this.maxEntries ||
      this.totalBytes + record.body.byteLength > this.maxTotalBytes
    ) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.delete(oldestKey);
    }

    if (record.body.byteLength > this.maxTotalBytes) {
      return false;
    }

    this.entries.set(key, record);
    this.totalBytes += record.body.byteLength;
    return true;
  }

  delete(key: string): void {
    const existing = this.entries.get(key);
    if (!existing) return;
    this.entries.delete(key);
    this.totalBytes = Math.max(0, this.totalBytes - existing.body.byteLength);
  }

  async coalesce(
    key: string,
    loader: () => Promise<CachedMediaEntry | null>,
  ): Promise<CachedMediaEntry | null> {
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const promise = loader().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  matchesIfNoneMatch(ifNoneMatchHeader: string | undefined, etag: string): boolean {
    if (!ifNoneMatchHeader) return false;
    const target = etag.trim();
    if (!target) return false;
    return ifNoneMatchHeader
      .split(',')
      .map((part) => part.trim())
      .some((part) => part === '*' || part === target || part === `W/${target}`);
  }
}
