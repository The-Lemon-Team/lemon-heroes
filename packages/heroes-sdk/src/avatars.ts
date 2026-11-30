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

export function registerRealHeroAvatar(keyOrId?: string | null, imageUrl?: string | null): void {
  const key = keyOrId?.trim();
  const url = imageUrl?.trim();
  if (!key) return;
  if (url) {
    REAL_AVATAR_REGISTRY.set(key, url);
  } else {
    REAL_AVATAR_REGISTRY.delete(key);
  }
}

export function getRegisteredRealHeroAvatar(keyOrId?: string | null): string | null {
  const key = keyOrId?.trim();
  if (!key) return null;
  return REAL_AVATAR_REGISTRY.get(key) ?? null;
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
    explicit ||
    (rawAvatar && HERO_IMAGE_SOURCE_RE.test(rawAvatar) ? rawAvatar : undefined) ||
    (rawAvatar ? REAL_AVATAR_REGISTRY.get(rawAvatar) : undefined) ||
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
