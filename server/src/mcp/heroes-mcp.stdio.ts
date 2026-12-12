#!/usr/bin/env node
import * as readline from 'node:readline';
import {
  HEROES_MCP_INSTRUCTIONS,
  HEROES_MCP_TOOLS,
} from './heroes-mcp.contract';
import { executeHeroesMcpTool, HeroesMcpBackend } from './heroes-mcp.executor';

export interface McpHttpRequestAuth {
  authorization?: string;
  apiKey?: string;
  adminToken?: string;
  profileId?: string;
}

export function createHttpHeroesMcpBackend(
  apiBaseUrl: string,
  auth?: McpHttpRequestAuth,
): HeroesMcpBackend {
  const base = apiBaseUrl.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(auth?.authorization ? { Authorization: auth.authorization } : {}),
    ...(auth?.apiKey ? { 'x-api-key': auth.apiKey } : {}),
    ...(auth?.adminToken ? { 'x-admin-token': auth.adminToken } : {}),
    ...(auth?.profileId ? { 'x-profile-id': auth.profileId } : {}),
  };

  const req = async (path: string, init?: RequestInit) => {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${text}`);
    }
    return text ? JSON.parse(text) : {};
  };

  return {
    listHeroes: (q) => {
      const p = new URLSearchParams();
      if (q?.category) p.set('category', q.category);
      if (q?.tower) p.set('tower', q.tower);
      if (q?.skill) p.set('skill', q.skill);
      if (q?.search) p.set('search', q.search);
      if (q?.isLead) p.set('isLead', q.isLead);
      const qs = p.toString();
      return req(`/heroes${qs ? `?${qs}` : ''}`);
    },
    getHero: (actor) => req(`/heroes/${encodeURIComponent(actor)}`),
    createHero: (dto) => req('/heroes', { method: 'POST', body: JSON.stringify(dto) }),
    updateHero: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      }),
    matchForTask: (dto) => req('/heroes/match', { method: 'POST', body: JSON.stringify(dto) }),
    upsertSkill: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}/skills`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    deleteSkill: (actor, skillId) =>
      req(`/heroes/${encodeURIComponent(actor)}/skills/${encodeURIComponent(skillId)}`, {
        method: 'DELETE',
      }),
    getShowcase: (actor, q) => {
      const p = new URLSearchParams();
      if (q?.slot) p.set('slot', q.slot);
      if (q?.intent) p.set('intent', q.intent);
      if (q?.vectorTag) p.set('vectorTag', q.vectorTag);
      if (q?.includeSeasons) p.set('includeSeasons', q.includeSeasons);
      const qs = p.toString();
      return req(`/heroes/${encodeURIComponent(actor)}/showcase${qs ? `?${qs}` : ''}`);
    },
    setAvatar: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}/avatar`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    deleteAvatar: (actor) =>
      req(`/heroes/${encodeURIComponent(actor)}/avatar`, { method: 'DELETE' }),
    addAsset: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}/showcase/assets`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    addAssetsBatch: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}/showcase/assets/batch`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    updateAsset: (actor, assetId, dto) =>
      req(
        `/heroes/${encodeURIComponent(actor)}/showcase/assets/${encodeURIComponent(assetId)}`,
        { method: 'PATCH', body: JSON.stringify(dto) },
      ),
    deleteAsset: (actor, assetId) =>
      req(
        `/heroes/${encodeURIComponent(actor)}/showcase/assets/${encodeURIComponent(assetId)}`,
        { method: 'DELETE' },
      ),
    postView: (actor, dto) =>
      req(`/heroes/${encodeURIComponent(actor)}/views`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    listStudioPrompts: (q) => {
      const p = new URLSearchParams();
      if (q?.heroId) p.set('heroId', q.heroId);
      if (q?.search) p.set('search', q.search);
      const qs = p.toString();
      return req(`/studio/prompts${qs ? `?${qs}` : ''}`);
    },
    listCards: (q) => {
      const p = new URLSearchParams();
      if (q?.heroId) p.set('heroId', String(q.heroId));
      if (q?.cardType) p.set('cardType', String(q.cardType));
      if (q?.rarity) p.set('rarity', String(q.rarity));
      if (q?.tower) p.set('tower', String(q.tower));
      if (q?.era) p.set('era', String(q.era));
      if (q?.search) p.set('search', String(q.search));
      const qs = p.toString();
      return req(`/cards${qs ? `?${qs}` : ''}`);
    },
    createCard: (dto) => req('/cards', { method: 'POST', body: JSON.stringify(dto) }),
    updateCard: (cardId, dto) =>
      req(`/cards/${encodeURIComponent(cardId)}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      }),
    listPortfolio: (q) => {
      const p = new URLSearchParams();
      if (q?.heroId) p.set('heroId', String(q.heroId));
      if (q?.skillId) p.set('skillId', String(q.skillId));
      if (q?.workType) p.set('workType', String(q.workType));
      if (q?.tower) p.set('tower', String(q.tower));
      if (q?.era) p.set('era', String(q.era));
      if (q?.featured) p.set('featured', 'true');
      if (q?.synergyOnly) p.set('synergyOnly', 'true');
      if (q?.search) p.set('search', String(q.search));
      const qs = p.toString();
      return req(`/portfolio${qs ? `?${qs}` : ''}`);
    },
    createPortfolioItem: (dto) =>
      req('/portfolio', { method: 'POST', body: JSON.stringify(dto) }),
    updatePortfolioItem: (itemId, dto) =>
      req(`/portfolio/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        body: JSON.stringify(dto),
      }),
    deletePortfolioItem: (itemId) =>
      req(`/portfolio/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
    listFeed: (q) => {
      const p = new URLSearchParams();
      if (q?.tower) p.set('tower', String(q.tower));
      if (q?.heroId) p.set('heroId', String(q.heroId));
      if (q?.intent) p.set('intent', String(q.intent));
      if (q?.vectorTag) p.set('vectorTag', String(q.vectorTag));
      if (q?.search) p.set('search', String(q.search));
      if (q?.limit) p.set('limit', String(q.limit));
      const qs = p.toString();
      return req(`/social/feed${qs ? `?${qs}` : ''}`);
    },
    createPost: (dto) => req('/social/posts', { method: 'POST', body: JSON.stringify(dto) }),
    reactPost: (postId, dto) =>
      req(`/social/posts/${encodeURIComponent(postId)}/react`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    getRelations: (hero) => req(`/heroes/${encodeURIComponent(hero)}/relations`),
    addRelation: (hero, dto) =>
      req(`/heroes/${encodeURIComponent(hero)}/relations`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    removeRelation: (hero, targetHeroId, relationType) => {
      const qs = relationType ? `?relationType=${encodeURIComponent(relationType)}` : '';
      return req(
        `/heroes/${encodeURIComponent(hero)}/relations/${encodeURIComponent(targetHeroId)}${qs}`,
        { method: 'DELETE' },
      );
    },
    listTowers: () => req('/towers'),
    getTower: (tower) => req(`/towers/${encodeURIComponent(tower)}`),
    listAchievements: (q) => {
      const p = new URLSearchParams();
      if (q?.heroId) p.set('heroId', q.heroId);
      if (q?.tower) p.set('tower', q.tower);
      const qs = p.toString();
      return req(`/achievements${qs ? `?${qs}` : ''}`);
    },
    awardAchievement: (dto) =>
      req('/achievements', { method: 'POST', body: JSON.stringify(dto) }),
    listTowerAssets: (tower) => req(`/towers/${encodeURIComponent(tower)}/assets`),
    attachTowerAsset: (tower, dto) =>
      req(`/towers/${encodeURIComponent(tower)}/assets`, {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
  };
}

export async function handleStdioRequest(
  backend: HeroesMcpBackend,
  msg: any,
): Promise<any | null> {
  if (!msg || typeof msg !== 'object') {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  }
  const id = msg.id ?? null;
  if (msg.method === 'notifications/initialized' || id === undefined) {
    return null;
  }

  try {
    switch (msg.method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: msg.params?.protocolVersion || '2025-03-26',
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'lemon-heroes-mcp', version: '0.1.0' },
            instructions: HEROES_MCP_INSTRUCTIONS,
          },
        };
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: HEROES_MCP_TOOLS } };
      case 'tools/call': {
        const res = await executeHeroesMcpTool(
          backend,
          String(msg.params?.name || ''),
          msg.params?.arguments || {},
        );
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }] },
        };
      }
      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${msg.method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
    };
  }
}

if (require.main === module) {
  const apiUrl = process.env.HEROES_API_URL || 'http://127.0.0.1:3050/api';
  const backend = createHttpHeroesMcpBackend(apiUrl, {
    authorization: process.env.HEROES_MCP_TOKEN
      ? `Bearer ${process.env.HEROES_MCP_TOKEN}`
      : undefined,
  });

  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed);
      const reply = await handleStdioRequest(backend, parsed);
      if (reply !== null) {
        process.stdout.write(`${JSON.stringify(reply)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
        })}\n`,
      );
    }
  });
}
