import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { CardsService } from '../cards/cards.service';
import { HeroCallerContext, HeroesService } from '../heroes/heroes.service';
import { PortfolioService } from '../portfolio/portfolio.service';
import { ShowcaseService } from '../showcase/showcase.service';
import { SocialService } from '../social/social.service';
import { TowersService } from '../towers/towers.service';
import {
  HEROES_MCP_INSTRUCTIONS,
  HEROES_MCP_TOOLS,
  McpToolDefinition,
  SwaggerMcpSyncReport,
  syncToolsWithOpenApi,
} from './heroes-mcp.contract';
import { executeHeroesMcpTool, HeroesMcpBackend } from './heroes-mcp.executor';

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, any>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export const SUPPORTED_MCP_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'] as const;

@Injectable()
export class McpService {
  private tools: McpToolDefinition[] = HEROES_MCP_TOOLS;
  private syncReport: SwaggerMcpSyncReport | null = null;

  constructor(
    private readonly heroesService: HeroesService,
    private readonly showcaseService: ShowcaseService,
    private readonly cardsService: CardsService,
    private readonly portfolioService: PortfolioService,
    private readonly socialService: SocialService,
    private readonly towersService: TowersService,
  ) {}

  syncWithOpenApi(openApiDoc: OpenAPIObject): void {
    const { tools, report } = syncToolsWithOpenApi(HEROES_MCP_TOOLS, openApiDoc);
    this.tools = tools;
    this.syncReport = report;
  }

  getSyncStatus() {
    return {
      service: 'lemon-heroes-mcp',
      toolsCount: this.tools.length,
      syncReport: this.syncReport,
    };
  }

  createSessionId(): string {
    return `lh_mcp_${crypto.randomUUID()}`;
  }

  private buildBackend(caller?: HeroCallerContext): HeroesMcpBackend {
    return {
      listHeroes: (q) => this.heroesService.findAll(q),
      getHero: (actor) => this.heroesService.findOne(actor),
      createHero: (dto) => this.heroesService.createHero(dto as any, caller),
      updateHero: (actor, dto) => this.heroesService.updateHero(actor, dto as any, caller),
      matchForTask: (dto) => this.heroesService.matchForTask(dto as any),
      upsertSkill: (actor, dto) => this.heroesService.upsertSkill(actor, dto as any, caller),
      deleteSkill: (actor, skillId) => this.heroesService.deleteSkill(actor, skillId, caller),
      getShowcase: (actor, q) =>
        this.showcaseService.getShowcase(actor, {
          slot: q?.slot,
          intent: q?.intent,
          vectorTag: q?.vectorTag,
          includeSeasons: q?.includeSeasons === 'true',
          profileId: caller?.profileId,
        }),
      setAvatar: (actor, dto) =>
        this.showcaseService.setCharacterAvatar(actor, dto as any, undefined, caller),
      deleteAvatar: (actor) => this.showcaseService.deleteCharacterAvatar(actor, caller),
      addAsset: (actor, dto) => this.showcaseService.addAsset(actor, dto as any, caller),
      addAssetsBatch: (actor, dto) => this.showcaseService.addAssetsBatch(actor, dto as any, caller),
      updateAsset: (actor, assetId, dto) =>
        this.showcaseService.updateAsset(actor, assetId, dto as any, caller),
      deleteAsset: (actor, assetId) => this.showcaseService.deleteAsset(actor, assetId, caller),
      postView: (actor, dto) => this.showcaseService.createViewNote(actor, dto as any, caller),
      listStudioPrompts: (q) =>
        this.showcaseService.listStudioPrompts({
          heroId: q?.heroId,
          search: q?.search,
        }),
      listCards: (q) => this.cardsService.listCards(q),
      createCard: (dto) => this.cardsService.createCard(dto as any, caller),
      updateCard: (cardId, dto) => this.cardsService.updateCard(cardId, dto as any, caller),
      listPortfolio: (q) => this.portfolioService.listPortfolio(q),
      createPortfolioItem: (dto) => this.portfolioService.createPortfolioItem(dto as any, caller),
      updatePortfolioItem: (itemId, dto) =>
        this.portfolioService.updatePortfolioItem(itemId, dto as any, caller),
      deletePortfolioItem: (itemId) => this.portfolioService.deletePortfolioItem(itemId, caller),
      listFeed: (q) => this.socialService.listFeed(q),
      createPost: (dto) => this.socialService.createPost(dto as any, caller),
      reactPost: (postId, dto) => this.socialService.toggleReaction(postId, dto as any, caller),
      getRelations: (hero) => this.socialService.getRelations(hero),
      addRelation: (hero, dto) => this.socialService.upsertRelation(hero, dto as any, caller),
      removeRelation: (hero, targetHeroId, relationType) =>
        this.socialService.removeRelation(hero, targetHeroId, relationType, caller),
      listTowers: () => this.towersService.listTowers(),
      getTower: (tower) => this.towersService.getTower(tower),
      listAchievements: (q) => this.towersService.listAchievements(q),
      awardAchievement: (dto) => this.towersService.awardAchievement(dto as any),
      listTowerAssets: (tower) => this.towersService.listAssets(tower),
      attachTowerAsset: (tower, dto) =>
        this.towersService.attachAsset(tower, dto as any),
    };
  }

  async handleJsonRpc(
    request: JsonRpcRequest,
    caller?: HeroCallerContext,
  ): Promise<JsonRpcResponse | null> {
    if (!request || typeof request !== 'object') {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid JSON-RPC request' },
      };
    }

    const id = request.id ?? null;
    if (request.method === 'notifications/initialized' || id === undefined) {
      return null;
    }

    try {
      switch (request.method) {
        case 'initialize': {
          const requestedVersion = request.params?.protocolVersion;
          const protocolVersion = SUPPORTED_MCP_PROTOCOL_VERSIONS.includes(requestedVersion)
            ? requestedVersion
            : SUPPORTED_MCP_PROTOCOL_VERSIONS[0];
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion,
              capabilities: { tools: { listChanged: false } },
              serverInfo: { name: 'lemon-heroes-mcp', version: '0.1.0' },
              instructions: HEROES_MCP_INSTRUCTIONS,
            },
          };
        }

        case 'ping':
          return { jsonrpc: '2.0', id, result: {} };

        case 'tools/list':
          return { jsonrpc: '2.0', id, result: { tools: this.tools } };

        case 'tools/call': {
          const toolName = String(request.params?.name || '');
          const args = (request.params?.arguments || {}) as Record<string, any>;
          const result = await executeHeroesMcpTool(this.buildBackend(caller), toolName, args);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
            },
          };
        }

        default:
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Method not found: ${request.method}` },
          };
      }
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32000,
          message: err instanceof Error ? err.message : String(err),
        },
      };
    }
  }
}
