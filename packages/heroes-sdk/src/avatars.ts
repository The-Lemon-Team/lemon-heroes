import { ACTOR_AVATARS_PART_1 } from './actor-avatars-1.svg';
import { ACTOR_AVATARS_PART_2, DEFAULT_ACTOR_AVATAR_SVG } from './actor-avatars-2.svg';

export { ACTOR_AVATARS_PART_1, ACTOR_AVATARS_PART_2, DEFAULT_ACTOR_AVATAR_SVG };

export const ALL_HERO_AVATAR_SVGS: Record<string, string> = {
  ...ACTOR_AVATARS_PART_1,
  ...ACTOR_AVATARS_PART_2,
};

export const HERO_IMAGE_SOURCE_RE =
  /^(?:\/|https?:\/\/|data:image\/|blob:)|\.(?:png|jpe?g|webp|gif|avif)(?:[?#].*)?$/i;

const REAL_AVATAR_REGISTRY = new Map<string, string>([
  ['alisa', '/avatars/alisa.png'],
  ['actor-alisa', '/avatars/alisa.png'],
]);

const REAL_AVATAR_LISTENERS = new Set<() => void>();
let realAvatarVersion = 0;

function notifyRealAvatarListeners(): void {
  realAvatarVersion += 1;
  for (const listener of REAL_AVATAR_LISTENERS) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors so registry updates never fail callers.
    }
  }
}

export function getRealHeroAvatarVersion(): number {
  return realAvatarVersion;
}

export function subscribeRealHeroAvatars(listener: () => void): () => void {
  REAL_AVATAR_LISTENERS.add(listener);
  return () => {
    REAL_AVATAR_LISTENERS.delete(listener);
  };
}

export function registerRealHeroAvatar(keyOrId?: string | null, imageUrl?: string | null): void {
  const key = keyOrId?.trim();
  const url = imageUrl?.trim();
  if (!key) return;
  const prev = REAL_AVATAR_REGISTRY.get(key);
  if (url) {
    if (prev === url) return;
    REAL_AVATAR_REGISTRY.set(key, url);
  } else {
    if (prev === undefined) return;
    REAL_AVATAR_REGISTRY.delete(key);
  }
  notifyRealAvatarListeners();
}

export interface HeroAvatarRegistryEntry {
  id?: string | null;
  actorId?: string | null;
  avatarIcon?: string | null;
  avatarImageUrl?: string | null;
}

export function registerRealHeroAvatars(entries: ReadonlyArray<HeroAvatarRegistryEntry>): void {
  let changed = false;
  for (const entry of entries) {
    const url = entry?.avatarImageUrl?.trim();
    if (!url) continue;
    for (const rawKey of [entry.id, entry.actorId, entry.avatarIcon]) {
      const key = rawKey?.trim();
      if (!key || REAL_AVATAR_REGISTRY.get(key) === url) continue;
      REAL_AVATAR_REGISTRY.set(key, url);
      changed = true;
    }
  }
  if (changed) {
    notifyRealAvatarListeners();
  }
}

export function getRegisteredRealHeroAvatar(keyOrId?: string | null): string | null {
  const key = keyOrId?.trim();
  if (!key) return null;
  return (
    REAL_AVATAR_REGISTRY.get(key) ??
    (key.startsWith('actor-')
      ? REAL_AVATAR_REGISTRY.get(key.slice('actor-'.length))
      : REAL_AVATAR_REGISTRY.get(`actor-${key}`)) ??
    null
  );
}

export function resolveHeroAvatarSvgInner(avatarKey?: string | null): string {
  const key = avatarKey?.trim() || 'alexey';
  return ALL_HERO_AVATAR_SVGS[key] ?? DEFAULT_ACTOR_AVATAR_SVG;
}

export function buildHeroAvatarSvgMarkup(avatarKey?: string | null): string {
  const key = (avatarKey?.trim() || 'alexey').replace(/["<>]/g, '');
  const inner = resolveHeroAvatarSvgInner(key);
  return `<svg viewBox="0 0 100 100" class="w-full h-full block pointer-events-none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${key}">${inner}</svg>`;
}

/**
 * Resolves a hero avatar URL, rewriting relative `/avatars/...` paths to `heroesBaseUrl` when provided.
 */
export function resolveHeroAvatarImageUrl(
  opts: {
    imageUrl?: string | null;
    avatar?: string | null;
    heroesBaseUrl?: string | null;
  },
): string | null {
  const explicit = opts.imageUrl?.trim();
  const rawAvatar = opts.avatar?.trim();
  const candidate =
    (explicit && HERO_IMAGE_SOURCE_RE.test(explicit) ? explicit : undefined) ||
    (rawAvatar && HERO_IMAGE_SOURCE_RE.test(rawAvatar) ? rawAvatar : undefined) ||
    (rawAvatar ? getRegisteredRealHeroAvatar(rawAvatar) : undefined) ||
    null;

  if (!candidate) return null;
  if (
    opts.heroesBaseUrl &&
    candidate.startsWith('/avatars/')
  ) {
    return `${opts.heroesBaseUrl.replace(/\/+$/, '')}${candidate}`;
  }
  return candidate;
}
