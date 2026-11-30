import assert from 'node:assert/strict';
import test from 'node:test';
import { HEROES_MCP_TOOLS, syncToolsWithOpenApi } from '../src/mcp/heroes-mcp.contract';
import { executeHeroesMcpTool } from '../src/mcp/heroes-mcp.executor';

test('HEROES_MCP_TOOLS syncs Swagger DTO metadata cleanly when OpenAPI doc is provided', () => {
  const fakeOpenApi: any = {
    openapi: '3.0.0',
    info: { title: 'Test', version: '0.1.0' },
    paths: {},
    components: {
      schemas: {
        CreateHeroDto: { properties: { name: { description: 'Swagger Hero Name' } } },
        MatchActorsForTaskDto: { properties: { limit: { default: 5 } } },
        UpsertActorSkillDto: { properties: { level: { default: 4 } } },
        SetCharacterAvatarDto: { properties: { url: { description: 'Direct URL' } } },
        CreateShowcaseAssetDto: { properties: { slot: { default: 'GALLERY' } } },
        CreateShowcaseAssetsBatchDto: { properties: { defaultVisibility: { enum: ['PUBLIC', 'PRIVATE'] } } },
        UpdateShowcaseAssetDto: { properties: { isFeatured: { type: 'boolean' } } },
        CreateCharacterViewNoteDto: { properties: { text: { type: 'string' } } },
        CreateHeroCardDto: { properties: { title: { type: 'string' } } },
        CreateHeroPostDto: { properties: { text: { type: 'string' } } },
        ReactHeroPostDto: { properties: { emoji: { default: '❤️' } } },
      },
    },
  };

  const { tools, report } = syncToolsWithOpenApi(HEROES_MCP_TOOLS, fakeOpenApi);
  assert.equal(report.missingSchemas.length, 0);
  assert.ok(report.syncedTools.includes('create_hero'));
  assert.ok(tools.length >= 20);
});

test('executeHeroesMcpTool routes list_actors and manage_hero_relation correctly', async () => {
  const calls: string[] = [];
  const backend: any = {
    listHeroes: async (q: any) => {
      calls.push(`listHeroes:${q.tower}`);
      return [];
    },
    getRelations: async (hero: string) => {
      calls.push(`getRelations:${hero}`);
      return { heroId: hero, outgoing: [], incoming: [] };
    },
  };

  await executeHeroesMcpTool(backend, 'list_actors', { tower: 'EARTH' });
  await executeHeroesMcpTool(backend, 'manage_hero_relation', { action: 'list', hero: 'actor-alisa' });
  assert.deepEqual(calls, ['listHeroes:EARTH', 'getRelations:actor-alisa']);
});
