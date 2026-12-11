import type { HeroFeedEventKind, HeroMediaAttachmentDto } from '@lemon/heroes-sdk';

const MEDIA_HUB_URL_RE = /\/api\/media\/(?!local\/)([^/?#]+)(?:\/|$)/i;

export const PRIMARY_ASSET_EVENT_KINDS = new Set<HeroFeedEventKind>([
  'avatar_updated',
  'card_created',
  'card_updated',
]);

export const SECONDARY_ASSET_EVENT_KINDS = new Set<HeroFeedEventKind>([
  'media_added',
  'music_added',
]);

/** Window within which an avatar/card announcement supersedes a showcase media_added post for the same media. */
export const ASSET_SUPERSESSION_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface AnnouncementPostLike {
  id: string;
  heroId: string;
  eventKind: HeroFeedEventKind;
  externalEventId: string | null;
  tags: string[];
  title: string | null;
  mediaAttachments: HeroMediaAttachmentDto[];
  eventMeta: Record<string, unknown>;
  createdAt: string;
}

export function normalizeMediaKeyUrl(raw?: string | null): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  const apiMatch = trimmed.match(/^https?:\/\/[^/]+(\/api\/media\/.*)$/i);
  return apiMatch ? apiMatch[1] : trimmed;
}

export function extractAttachmentMediaKeys(att: {
  mediaAssetId?: string | null;
  url?: string | null;
  thumbnailUrl?: string | null;
}): Set<string> {
  const keys = new Set<string>();
  const mediaId = att.mediaAssetId?.trim();
  if (mediaId) {
    keys.add(`media:${mediaId}`);
  }

  for (const rawUrl of [att.url, att.thumbnailUrl]) {
    const clean = normalizeMediaKeyUrl(rawUrl);
    if (!clean) continue;
    const hubMatch = clean.match(MEDIA_HUB_URL_RE);
    if (hubMatch?.[1]) {
      keys.add(`media:${hubMatch[1]}`);
    } else {
      keys.add(`url:${clean}`);
    }
  }
  return keys;
}

export function extractPostMediaKeys(
  post: Pick<AnnouncementPostLike, 'mediaAttachments' | 'eventMeta'>,
): Set<string> {
  const keys = new Set<string>();
  for (const att of post.mediaAttachments ?? []) {
    for (const k of extractAttachmentMediaKeys(att)) {
      keys.add(k);
    }
  }
  const metaMediaId =
    typeof post.eventMeta?.mediaAssetId === 'string' ? post.eventMeta.mediaAssetId.trim() : '';
  if (metaMediaId) {
    keys.add(`media:${metaMediaId}`);
  }
  if (Array.isArray(post.eventMeta?.mediaAssetIds)) {
    for (const id of post.eventMeta.mediaAssetIds) {
      const clean = String(id || '').trim();
      if (clean) keys.add(`media:${clean}`);
    }
  }
  return keys;
}

export function isShowcaseAssetAnnouncement(
  post: Pick<AnnouncementPostLike, 'eventKind' | 'externalEventId' | 'tags'>,
): boolean {
  if (!SECONDARY_ASSET_EVENT_KINDS.has(post.eventKind)) return false;
  if (post.externalEventId?.startsWith('tower:asset:')) return false;
  if (post.tags?.includes('tower-asset')) return false;
  return true;
}

export function isWithinSupersessionWindow(isoA: string, isoB: string): boolean {
  const tsA = Date.parse(isoA);
  const tsB = Date.parse(isoB);
  if (Number.isNaN(tsA) || Number.isNaN(tsB)) return true;
  return Math.abs(tsA - tsB) <= ASSET_SUPERSESSION_WINDOW_MS;
}

export function hasOverlappingMediaKey(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  for (const key of a) {
    if (b.has(key)) return true;
  }
  return false;
}

export function pruneSupersededAttachments(
  mediaAttachments: HeroMediaAttachmentDto[],
  eventMeta: Record<string, unknown>,
  supersededKeys: Set<string>,
): {
  changed: boolean;
  remainingAttachments: HeroMediaAttachmentDto[];
  nextEventMeta: Record<string, unknown>;
} {
  if (supersededKeys.size === 0 || mediaAttachments.length === 0) {
    return { changed: false, remainingAttachments: mediaAttachments, nextEventMeta: eventMeta };
  }

  const assetIds = Array.isArray(eventMeta?.assetIds)
    ? eventMeta.assetIds.map((id) => String(id))
    : [];
  const alignedAssetIds = assetIds.length === mediaAttachments.length;

  const remainingAttachments: HeroMediaAttachmentDto[] = [];
  const remainingAssetIds: string[] = [];
  let changed = false;

  for (let i = 0; i < mediaAttachments.length; i++) {
    const att = mediaAttachments[i];
    const attKeys = extractAttachmentMediaKeys(att);
    if (hasOverlappingMediaKey(attKeys, supersededKeys)) {
      changed = true;
      continue;
    }
    remainingAttachments.push(att);
    if (alignedAssetIds) {
      remainingAssetIds.push(assetIds[i]);
    }
  }

  if (!changed) {
    return { changed: false, remainingAttachments: mediaAttachments, nextEventMeta: eventMeta };
  }

  const remainingMediaIds = remainingAttachments
    .map((a) => a.mediaAssetId)
    .filter((id): id is string => Boolean(id));

  const nextEventMeta: Record<string, unknown> = {
    ...(eventMeta ?? {}),
    count: remainingAttachments.length,
    ...(alignedAssetIds ? { assetIds: remainingAssetIds } : {}),
    ...(Array.isArray(eventMeta?.mediaAssetIds) ? { mediaAssetIds: remainingMediaIds } : {}),
  };

  return { changed: true, remainingAttachments, nextEventMeta };
}
