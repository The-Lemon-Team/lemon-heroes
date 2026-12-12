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
        UpdateHeroDto: { properties: { name: { description: 'Updated Hero Name' } } },
        MatchActorsForTaskDto: { properties: { limit: { default: 5 } } },
        UpsertActorSkillDto: { properties: { level: { default: 4 } } },
        SetCharacterAvatarDto: { properties: { url: { description: 'Direct URL' } } },
        CreateShowcaseAssetDto: { properties: { slot: { default: 'GALLERY' } } },
        CreateShowcaseAssetsBatchDto: { properties: { defaultVisibility: { enum: ['PUBLIC', 'PRIVATE'] } } },
        UpdateShowcaseAssetDto: { properties: { sortOrder: { type: 'number' } } },
        CreateCharacterViewNoteDto: { properties: { text: { type: 'string' } } },
        CreateHeroCardDto: { properties: { title: { type: 'string' } } },
        UpdateHeroCardDto: { properties: { title: { type: 'string' } } },
        CreatePortfolioItemDto: { properties: { title: { type: 'string' } } },
        UpdatePortfolioItemDto: { properties: { title: { type: 'string' } } },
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

test('executeHeroesMcpTool routes list_actors, update_hero, update_hero_card, list_studio_prompts, and manage_hero_relation correctly', async () => {
  const calls: string[] = [];
  const backend: any = {
    listHeroes: async (q: any) => {
      calls.push(`listHeroes:${q.tower}`);
      return [
        {
          id: 'actor-alisa',
          handle: 'alisa_quantum',
          name: 'Алиса',
          title: 'Дизайнер',
          category: 'HUMAN',
          tower: 'EARTH',
          avatarIcon: 'alisa',
          avatarImageUrl: null,
          accentColor: 'violet',
          skills: [{ id: 's1', name: 'UI' }],
        },
      ];
    },
    updateHero: async (actor: string, dto: any) => {
      calls.push(`updateHero:${actor}:${dto.era}`);
      return { id: actor };
    },
    updateCard: async (cardId: string, dto: any) => {
      calls.push(`updateCard:${cardId}:${dto.mediaAssetId}`);
      return { id: cardId };
    },
    listStudioPrompts: async (q: any) => {
      calls.push(`listStudioPrompts:${q.heroId}:${q.search ?? ''}`);
      return [];
    },
    getRelations: async (hero: string) => {
      calls.push(`getRelations:${hero}`);
      return { heroId: hero, outgoing: [], incoming: [] };
    },
  };

  const compactList: any = await executeHeroesMcpTool(backend, 'list_actors', {
    tower: 'EARTH',
    compact: true,
  });
  assert.equal(compactList[0].id, 'actor-alisa');
  assert.equal(compactList[0].skills, undefined);
  await executeHeroesMcpTool(backend, 'update_hero', { actor: 'actor-alisa', era: 'cyberpunk' });
  await executeHeroesMcpTool(backend, 'update_hero_card', { cardId: 'card-1', mediaAssetId: 'm-1' });
  await executeHeroesMcpTool(backend, 'list_studio_prompts', { heroId: 'actor-alisa', search: 'clouds' });
  await executeHeroesMcpTool(backend, 'manage_hero_relation', { action: 'list', hero: 'actor-alisa' });
  assert.deepEqual(calls, [
    'listHeroes:EARTH',
    'updateHero:actor-alisa:cyberpunk',
    'updateCard:card-1:m-1',
    'listStudioPrompts:actor-alisa:clouds',
    'getRelations:actor-alisa',
  ]);
});
