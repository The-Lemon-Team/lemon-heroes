import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const PROFILE_ADMIN_TOKEN_PREFIX = 'lh_adm_';
export const PROFILE_USER_TOKEN_PREFIX = 'lh_tok_';

export const DEFAULT_ADMIN_SCOPES = [
  'heroes:read',
  'heroes:write',
  'mcp:access',
  'admin',
] as const;

export const DEFAULT_USER_SCOPES = [
  'heroes:read',
  'heroes:write',
  'mcp:access',
] as const;

export type TokenSource = 'authorization' | 'x-api-key' | 'x-admin-token';

export interface ExtractedProfileToken {
  token: string;
  source: TokenSource;
}

export function generateProfileToken(isAdmin: boolean): {
  token: string;
  tokenHash: string;
  tokenPrefix: string;
} {
  const prefix = isAdmin ? PROFILE_ADMIN_TOKEN_PREFIX : PROFILE_USER_TOKEN_PREFIX;
  const token = prefix + randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: hashProfileToken(token),
    tokenPrefix: token.slice(0, 14),
  };
}

export function hashProfileToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyProfileToken(token: string, storedHash: string): boolean {
  if (!token || !storedHash) return false;
  const a = Buffer.from(hashProfileToken(token), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function firstHeaderValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] || '').trim();
  return typeof value === 'string' ? value.trim() : '';
}

export function extractProfileAuthToken(
  headers: Record<string, string | string[] | undefined> | undefined,
): ExtractedProfileToken | null {
  if (!headers) return null;

  const authHeader = firstHeaderValue(headers['authorization'] ?? headers['Authorization']);
  if (authHeader) {
    const bearerMatch = /^Bearer\s+(\S+)$/i.exec(authHeader);
    const candidate = bearerMatch ? bearerMatch[1].trim() : authHeader;
    if (candidate) return { token: candidate, source: 'authorization' };
  }

  const apiKey = firstHeaderValue(headers['x-api-key'] ?? headers['X-Api-Key']);
  if (apiKey) return { token: apiKey, source: 'x-api-key' };

  const adminToken = firstHeaderValue(headers['x-admin-token'] ?? headers['X-Admin-Token']);
  if (adminToken) return { token: adminToken, source: 'x-admin-token' };

  return null;
}

export function normalizeTokenScopes(input: unknown, isAdmin: boolean): string[] {
  if (!Array.isArray(input) || input.length === 0) {
    return [...(isAdmin ? DEFAULT_ADMIN_SCOPES : DEFAULT_USER_SCOPES)];
  }
  const cleaned = input
    .map((s) => String(s || '').trim())
    .filter((s) => Boolean(s) && (isAdmin || s !== 'admin'));
  return cleaned.length > 0
    ? Array.from(new Set(cleaned))
    : [...(isAdmin ? DEFAULT_ADMIN_SCOPES : DEFAULT_USER_SCOPES)];
}
