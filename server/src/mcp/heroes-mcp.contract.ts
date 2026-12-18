import type { OpenAPIObject } from '@nestjs/swagger';

export interface JsonSchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
  default?: unknown;
  items?: Record<string, unknown>;
  nullable?: boolean;
  minimum?: number;
  maximum?: number;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  swaggerDto?: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, JsonSchemaProperty>;
    required?: string[];
  };
}

export interface SwaggerMcpSyncReport {
  syncedTools: string[];
  missingSchemas: string[];
  syncedAt: string;
}

export const HEROES_MCP_INSTRUCTIONS =
  'Lemon Heroes MCP Server — Character Social Network, Skill Portfolios, Lore Cards (Legendary Era Stories), Showcase Asset Vault, and Avatar Studio. ' +
  'Authenticate remotely via `Authorization: Bearer <token>` or `x-api-key: <token>`. ' +
  'Use list_actors / get_actor / create_hero / update_hero / match_actors_for_task / upsert_actor_skill / delete_actor_skill to manage heroes and skills; ' +
  'list_hero_portfolio / create_portfolio_item / update_portfolio_item / delete_portfolio_item to manage portfolio works linked to one or more skills; ' +
  'get_character_showcase / add_showcase_asset / add_showcase_assets_batch / update_showcase_asset / delete_showcase_asset / set_character_avatar / delete_character_avatar / list_studio_prompts for showcases, SKIN_ERA assets, prompts, and avatars; ' +
  'list_hero_cards / create_hero_card / update_hero_card for lore story cards with legendarity (COMMON/RARE/EPIC/MYTHIC); and list_hero_feed / create_hero_post / react_hero_post / manage_hero_relation for the character social network. ' +
  'Tower social profiles: list_towers / get_tower, list_achievements / award_achievement, list_tower_assets / attach_tower_asset.';

export const HEROES_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'list_actors',
    description: 'List Lemon Heroes characters with portfolio skills, filtered by category, tower (FIRE/AIR/EARTH/WATER), skill, search, or isLead.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Hero category filter (HUMAN, MYTHIC, CYBER, SAGE).' },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'], description: 'Filter by Space Tower.' },
        specialization: {
          type: 'string',
          enum: ['DEVELOPER', 'ARCHITECT', 'MANAGER', 'ANALYST', 'QA', 'DESIGNER', 'DEVOPS', 'WRITER', 'RND'],
          description: 'Filter by primary or secondary employee specialization.',
        },
        workMode: {
          type: 'string',
          enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'],
          description: 'Filter by collaboration/dialogue mode.',
        },
        guildRank: {
          type: 'string',
          enum: ['INITIATE', 'ADEPT', 'VETERAN', 'MENTOR', 'MASTER'],
          description: 'Filter by guild/tower hierarchy rank.',
        },
        skill: { type: 'string', description: 'Filter by skill name, ID, category, or tag.' },
        search: { type: 'string', description: 'Search by id, handle, name, title, skills, or affinities.' },
        isLead: { type: 'boolean', description: 'Filter lead heroes.' },
        compact: {
          type: 'boolean',
          default: false,
          description: 'Return compact hero summaries (id, handle, name, title, category, tower, avatarImageUrl) instead of full profiles.',
        },
      },
    },
  },
  {
    name: 'get_actor',
    description: 'Get a full hero profile card by ID or handle.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Hero ID or handle (e.g. "actor-alisa", "alisa_quantum").' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'create_hero',
    description: 'Create a new hero identity card in Lemon Heroes.',
    swaggerDto: 'CreateHeroDto',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Optional custom ID (auto-generated from handle/name if omitted).' },
        handle: { type: 'string', description: 'Unique handle slug.' },
        name: { type: 'string', description: 'Display name of the hero.' },
        title: { type: 'string', description: 'Hero role/headline.' },
        category: { type: 'string', enum: ['HUMAN', 'MYTHIC', 'CYBER', 'SAGE'], default: 'CYBER' },
        categoryLabel: { type: 'string', description: 'Human-readable category badge.' },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        specialization: {
          type: 'string',
          enum: ['DEVELOPER', 'ARCHITECT', 'MANAGER', 'ANALYST', 'QA', 'DESIGNER', 'DEVOPS', 'WRITER', 'RND'],
        },
        secondarySpecializations: {
          type: 'array',
          items: { type: 'string' },
        },
        workMode: {
          type: 'string',
          enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'],
        },
        avatarIcon: { type: 'string', default: 'alisa' },
        avatarImageUrl: { type: 'string', description: 'Optional real image avatar URL.' },
        accentColor: { type: 'string', enum: ['amber', 'emerald', 'indigo', 'rose', 'cyan', 'violet'], default: 'violet' },
        rankLabel: { type: 'string', description: 'Rank badge label.' },
        guildRank: {
          type: 'string',
          enum: ['INITIATE', 'ADEPT', 'VETERAN', 'MENTOR', 'MASTER'],
          default: 'INITIATE',
          description: 'Guild/tower rank tier (default INITIATE).',
        },
        quote: { type: 'string' },
        paradoxPhilosophy: { type: 'string' },
        favoriteDesire: { type: 'string' },
        affinities: { type: 'array', items: { type: 'string' } },
        engineeringRole: { type: 'string' },
        everydayRole: { type: 'string' },
        workConditions: { type: 'array', items: { type: 'string' } },
        sampleVoices: { type: 'object', description: 'Sample lines { support, counter, paradox }.' },
        era: { type: 'string' },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_hero',
    description: 'Update profile fields, quote, philosophy, tower, rank (Master only, with optional chronology comment), or sample lines of an existing hero.',
    swaggerDto: 'UpdateHeroDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Hero ID or handle.' },
        name: { type: 'string' },
        title: { type: 'string' },
        category: { type: 'string', enum: ['HUMAN', 'MYTHIC', 'CYBER', 'SAGE'] },
        categoryLabel: { type: 'string' },
        avatarIcon: { type: 'string' },
        accentColor: { type: 'string', enum: ['amber', 'emerald', 'indigo', 'rose', 'cyan', 'violet'] },
        rankLabel: { type: 'string' },
        guildRank: {
          type: 'string',
          enum: ['INITIATE', 'ADEPT', 'VETERAN', 'MENTOR', 'MASTER'],
          description: 'Target guild/tower rank (can only be changed by a Tower/Genesis Master or admin).',
        },
        rankComment: {
          type: 'string',
          description: 'Master comment recorded in chronology when changing guildRank.',
        },
        quote: { type: 'string' },
        paradoxPhilosophy: { type: 'string' },
        favoriteDesire: { type: 'string' },
        affinities: { type: 'array', items: { type: 'string' } },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'], nullable: true },
        specialization: {
          type: 'string',
          enum: ['DEVELOPER', 'ARCHITECT', 'MANAGER', 'ANALYST', 'QA', 'DESIGNER', 'DEVOPS', 'WRITER', 'RND'],
          nullable: true,
        },
        secondarySpecializations: { type: 'array', items: { type: 'string' } },
        workMode: {
          type: 'string',
          enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'],
          nullable: true,
        },
        engineeringRole: { type: 'string', nullable: true },
        everydayRole: { type: 'string', nullable: true },
        workConditions: { type: 'array', items: { type: 'string' } },
        era: { type: 'string', nullable: true },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
        sampleVoices: { type: 'object' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'match_actors_for_task',
    description: 'Match and rank heroes for a task or proposal based on skills, levels, workConditions, and tower.',
    swaggerDto: 'MatchActorsForTaskDto',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'Task title or description.' },
        requiredSkills: { type: 'array', items: { type: 'string' } },
        requiredConditions: { type: 'array', items: { type: 'string' } },
        requiredSpecializations: { type: 'array', items: { type: 'string' } },
        workMode: { type: 'string', enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'] },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        limit: { type: 'number', minimum: 1, maximum: 24, default: 5 },
      },
    },
  },
  {
    name: 'upsert_actor_skill',
    description: 'Add or update a structured portfolio skill on a hero.',
    swaggerDto: 'UpsertActorSkillDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string', description: 'Hero ID or handle.' },
        id: { type: 'string' },
        name: { type: 'string' },
        category: {
          type: 'string',
          enum: ['ENGINEERING', 'ARCHITECTURE', 'DESIGN', 'STRATEGY', 'COMMUNICATION', 'AI_OPS', 'CRAFT'],
          default: 'ENGINEERING',
        },
        level: { type: 'number', minimum: 1, maximum: 5, default: 4 },
        description: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        isPrimary: { type: 'boolean', default: false },
        source: { type: 'string', enum: ['CANONICAL', 'CUSTOM', 'AGENT'], default: 'AGENT' },
      },
      required: ['actor', 'name'],
    },
  },
  {
    name: 'delete_actor_skill',
    description: 'Remove a portfolio skill from a hero.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        skillId: { type: 'string' },
      },
      required: ['actor', 'skillId'],
    },
  },
  {
    name: 'get_character_showcase',
    description: 'Get a Hero Showcase (curated visual assets, posts, cards, relations, vectors, and Seasons feed).',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'SKIN_ERA', 'GALLERY'],
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
        },
        vectorTag: { type: 'string' },
        includeSeasons: { type: 'boolean', default: false },
      },
      required: ['actor'],
    },
  },
  {
    name: 'set_character_avatar',
    description: 'Upload or update a real PNG/JPG/WebP avatar image via url, dataBase64, or showcaseAssetId.',
    swaggerDto: 'SetCharacterAvatarDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        url: { type: 'string' },
        dataBase64: { type: 'string' },
        filename: { type: 'string' },
        mimeType: { type: 'string' },
        showcaseAssetId: { type: 'string' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'delete_character_avatar',
    description: 'Delete custom avatar image and revert hero to canonical SVG icon.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
      },
      required: ['actor'],
    },
  },
  {
    name: 'add_showcase_asset',
    description: 'Add or upload a visual media asset into a hero Showcase store.',
    swaggerDto: 'CreateShowcaseAssetDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        mediaAssetId: { type: 'string' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
          default: 'GALLERY',
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
          default: 'showcase',
        },
        vectorTag: { type: 'string' },
        title: { type: 'string' },
        caption: { type: 'string' },
        url: { type: 'string' },
        thumbnailUrl: { type: 'string' },
        filename: { type: 'string' },
        mimeType: { type: 'string' },
        dataBase64: { type: 'string' },
        sourceAssetId: { type: 'string' },
        style: { type: 'string', description: 'Visual art style tag (e.g. arcane-cartoon, retro-anime).' },
        prompt: { type: 'string', description: 'Generation prompt used to produce this asset.' },
        tags: { type: 'array', items: { type: 'string' } },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' },
        sortOrder: { type: 'number', default: 0 },
      },
      required: ['actor'],
    },
  },
  {
    name: 'add_showcase_assets_batch',
    description: 'Upload or attach multiple showcase assets in a single call.',
    swaggerDto: 'CreateShowcaseAssetsBatchDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              slot: { type: 'string', enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'] },
              intent: { type: 'string', enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] },
              vectorTag: { type: 'string' },
              title: { type: 'string' },
              caption: { type: 'string' },
              prompt: { type: 'string' },
              style: { type: 'string' },
              url: { type: 'string' },
              dataBase64: { type: 'string' },
              filename: { type: 'string' },
              mimeType: { type: 'string' },
              mediaAssetId: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
              visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
              sortOrder: { type: 'number' },
            },
          },
        },
        defaultSlot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'],
        },
        defaultIntent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
        },
        defaultVectorTag: { type: 'string' },
        defaultCaption: { type: 'string' },
        defaultPrompt: { type: 'string' },
        defaultVisibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
      },
      required: ['actor', 'items'],
    },
  },
  {
    name: 'update_showcase_asset',
    description: 'Update slot, intent, vectorTag, title, caption, prompt, or sortOrder of a Showcase asset.',
    swaggerDto: 'UpdateShowcaseAssetDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        assetId: { type: 'string' },
        slot: {
          type: 'string',
          enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'SKIN_ERA', 'GALLERY'],
        },
        intent: {
          type: 'string',
          enum: ['showcase', 'support', 'counter', 'paradox', 'summary'],
        },
        vectorTag: { type: 'string', nullable: true },
        title: { type: 'string', nullable: true },
        caption: { type: 'string', nullable: true },
        prompt: { type: 'string', nullable: true },
        sortOrder: { type: 'number' },
      },
      required: ['actor', 'assetId'],
    },
  },
  {
    name: 'delete_showcase_asset',
    description: 'Remove an asset from a hero Showcase store.',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        assetId: { type: 'string' },
      },
      required: ['actor', 'assetId'],
    },
  },
  {
    name: 'post_character_view',
    description: 'Publish a hero worldview / development vector post synced to Lemon Seasons.',
    swaggerDto: 'CreateCharacterViewNoteDto',
    inputSchema: {
      type: 'object',
      properties: {
        actor: { type: 'string' },
        title: { type: 'string' },
        text: { type: 'string' },
        type: { type: 'string', enum: ['thought', 'action', 'proposal'], default: 'thought' },
        moodEmoji: { type: 'string', default: '✨' },
        vectorTag: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        mediaAssetIds: { type: 'array', items: { type: 'string' } },
        todoList: { type: 'array', items: { type: 'object' } },
        pinToHero: { type: 'boolean', default: true },
      },
      required: ['actor', 'text'],
    },
  },
  {
    name: 'list_studio_prompts',
    description: 'List prompt + result pairs across showcase assets, hero cards, and the canonical prompt library.',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string', description: 'Optional hero ID or handle filter.' },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'list_hero_portfolio',
    description: 'List hero portfolio works & skill examples (supports filtering by heroId, skillId, workType, tower, era, featured, synergyOnly, search).',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string' },
        skillId: { type: 'string', description: 'Filter works demonstrating a specific skill ID.' },
        workType: { type: 'string', enum: ['EXAMPLE', 'CASE', 'CONCEPT', 'SYNERGY'] },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        era: { type: 'string' },
        featured: { type: 'boolean' },
        synergyOnly: { type: 'boolean', description: 'Only return works combining 2+ skills.' },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'create_portfolio_item',
    description: 'Add a portfolio work/case attached to one or more hero skills (and optional showcase assets or Media Hub artwork).',
    swaggerDto: 'CreatePortfolioItemDto',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        description: { type: 'string' },
        workType: { type: 'string', enum: ['EXAMPLE', 'CASE', 'CONCEPT', 'SYNERGY'], default: 'EXAMPLE' },
        skillIds: { type: 'array', items: { type: 'string' }, description: 'One or more hero skill IDs.' },
        assetIds: { type: 'array', items: { type: 'string' }, description: 'Optional linked showcase asset IDs.' },
        gallery: {
          type: 'array',
          items: { type: 'object' },
          description: 'Optional gallery of images (showcase assets or Media Hub uploads); mark one with isMain: true for the main cover.',
        },
        coverUrl: { type: 'string' },
        thumbnailUrl: { type: 'string' },
        mediaAssetId: { type: 'string' },
        dataBase64: { type: 'string' },
        filename: { type: 'string' },
        mimeType: { type: 'string' },
        era: { type: 'string' },
        style: { type: 'string' },
        prompt: { type: 'string' },
        resultUrl: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        metrics: { type: 'object' },
        isFeatured: { type: 'boolean', default: false },
        sortOrder: { type: 'number', default: 0 },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' },
      },
      required: ['heroId', 'title', 'skillIds'],
    },
  },
  {
    name: 'update_portfolio_item',
    description: 'Update an existing portfolio work (skills, linked assets, description, cover, or featured flag).',
    swaggerDto: 'UpdatePortfolioItemDto',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'Portfolio work ID or slug.' },
        title: { type: 'string' },
        subtitle: { type: 'string', nullable: true },
        description: { type: 'string', nullable: true },
        workType: { type: 'string', enum: ['EXAMPLE', 'CASE', 'CONCEPT', 'SYNERGY'] },
        skillIds: { type: 'array', items: { type: 'string' } },
        assetIds: { type: 'array', items: { type: 'string' } },
        gallery: {
          type: 'array',
          items: { type: 'object' },
          description: 'Updated gallery of images; mark one with isMain: true to set the main card cover.',
        },
        coverUrl: { type: 'string', nullable: true },
        thumbnailUrl: { type: 'string', nullable: true },
        mediaAssetId: { type: 'string', nullable: true },
        era: { type: 'string', nullable: true },
        style: { type: 'string', nullable: true },
        prompt: { type: 'string', nullable: true },
        resultUrl: { type: 'string', nullable: true },
        tags: { type: 'array', items: { type: 'string' } },
        metrics: { type: 'object' },
        isFeatured: { type: 'boolean' },
        sortOrder: { type: 'number' },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'] },
      },
      required: ['itemId'],
    },
  },
  {
    name: 'delete_portfolio_item',
    description: 'Remove a work from a hero portfolio.',
    inputSchema: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'Portfolio work ID or slug.' },
      },
      required: ['itemId'],
    },
  },
  {
    name: 'list_hero_cards',
    description: 'List lore story cards (character chronicles & mythic era stories with legendarity).',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string' },
        cardType: { type: 'string', enum: ['IDENTITY', 'SKIN', 'DECISION', 'ERA'] },
        rarity: { type: 'string', enum: ['COMMON', 'RARE', 'EPIC', 'MYTHIC'] },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        era: { type: 'string' },
        search: { type: 'string' },
      },
    },
  },
  {
    name: 'create_hero_card',
    description: 'Store a new collectible, era skin, or decision card for a hero (with optional dataBase64 or mediaAssetId artwork).',
    swaggerDto: 'CreateHeroCardDto',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string' },
        slug: { type: 'string' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        description: { type: 'string' },
        cardType: { type: 'string', enum: ['IDENTITY', 'SKIN', 'DECISION', 'ERA'], default: 'SKIN' },
        rarity: { type: 'string', enum: ['COMMON', 'RARE', 'EPIC', 'MYTHIC'], default: 'RARE' },
        era: { type: 'string' },
        intent: { type: 'string', enum: ['showcase', 'support', 'counter', 'paradox', 'summary'], default: 'showcase' },
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        artworkUrl: { type: 'string' },
        thumbnailUrl: { type: 'string' },
        mediaAssetId: { type: 'string' },
        dataBase64: { type: 'string' },
        filename: { type: 'string' },
        mimeType: { type: 'string' },
        prompt: { type: 'string' },
        style: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        stats: { type: 'object' },
        visibility: { type: 'string', enum: ['PUBLIC', 'PRIVATE'], default: 'PUBLIC' },
      },
      required: ['heroId', 'title'],
    },
  },
  {
    name: 'update_hero_card',
    description: 'Update artwork, prompt, rarity, era, or metadata on an existing hero card.',
    swaggerDto: 'UpdateHeroCardDto',
    inputSchema: {
      type: 'object',
      properties: {
        cardId: { type: 'string', description: 'Card ID or slug.' },
        title: { type: 'string' },
        subtitle: { type: 'string', nullable: true },
        description: { type: 'string', nullable: true },
        cardType: { type: 'string', enum: ['IDENTITY', 'SKIN', 'DECISION', 'ERA'] },
        rarity: { type: 'string', enum: ['COMMON', 'RARE', 'EPIC', 'MYTHIC'] },
        era: { type: 'string', nullable: true },
        intent: { type: 'string', enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] },
        artworkUrl: { type: 'string', nullable: true },
        thumbnailUrl: { type: 'string', nullable: true },
        mediaAssetId: { type: 'string', nullable: true },
        prompt: { type: 'string', nullable: true },
        style: { type: 'string', nullable: true },
        tags: { type: 'array', items: { type: 'string' } },
        stats: { type: 'object' },
      },
      required: ['cardId'],
    },
  },
  {
    name: 'list_hero_feed',
    description: 'Read the character social network feed (filterable by tower, heroId, intent, vectorTag, search).',
    inputSchema: {
      type: 'object',
      properties: {
        tower: { type: 'string', enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] },
        heroId: { type: 'string' },
        intent: { type: 'string', enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] },
        vectorTag: { type: 'string' },
        search: { type: 'string' },
        limit: { type: 'number', minimum: 1, maximum: 100, default: 20 },
      },
    },
  },
  {
    name: 'create_hero_post',
    description: 'Publish a social post or threaded reply as a hero (mirrored to Lemon Seasons).',
    swaggerDto: 'CreateHeroPostDto',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string' },
        coHeroId: { type: 'string' },
        parentPostId: { type: 'string' },
        postType: { type: 'string', enum: ['thought', 'action', 'proposal', 'dialogue'], default: 'thought' },
        intent: { type: 'string', enum: ['showcase', 'support', 'counter', 'paradox', 'summary'], default: 'showcase' },
        title: { type: 'string' },
        text: { type: 'string' },
        moodEmoji: { type: 'string', default: '✨' },
        vectorTag: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        cardId: { type: 'string' },
        portfolioItemId: { type: 'string', description: 'Optional Portfolio work ID to embed in post.' },
        isPinned: { type: 'boolean', default: false },
      },
      required: ['heroId', 'text'],
    },
  },
  {
    name: 'react_hero_post',
    description: 'Toggle a character emoji reaction on a social post.',
    swaggerDto: 'ReactHeroPostDto',
    inputSchema: {
      type: 'object',
      properties: {
        postId: { type: 'string' },
        reactorHeroId: { type: 'string' },
        emoji: { type: 'string', default: '❤️' },
      },
      required: ['postId', 'reactorHeroId'],
    },
  },
  {
    name: 'manage_hero_relation',
    description: 'List or update FOLLOW / ALLY / RIVAL / MENTOR social relationships between heroes.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'remove'], default: 'list' },
        hero: { type: 'string', description: 'Source hero ID or handle.' },
        targetHeroId: { type: 'string', description: 'Target hero ID or handle (for add/remove).' },
        relationType: { type: 'string', enum: ['FOLLOW', 'ALLY', 'RIVAL', 'MENTOR'], default: 'FOLLOW' },
        note: { type: 'string' },
      },
      required: ['hero'],
    },
  },
  {
    name: 'list_towers',
    description: 'List the five Lemon towers (GENESIS + four elements) with hero, achievement and asset counts.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_tower',
    description: 'Get a tower social profile: banner, hero roster, achievements wall and asset gallery.',
    inputSchema: {
      type: 'object',
      properties: {
        tower: { type: 'string', description: 'Tower slug or element (genesis, fire, water, earth, air).' },
      },
      required: ['tower'],
    },
  },
  {
    name: 'list_achievements',
    description: 'List tower achievements, optionally filtered by recipient hero or tower.',
    inputSchema: {
      type: 'object',
      properties: {
        heroId: { type: 'string', description: 'Filter by recipient hero ID.' },
        tower: { type: 'string', enum: ['GENESIS', 'FIRE', 'AIR', 'EARTH', 'WATER'] },
      },
    },
  },
  {
    name: 'award_achievement',
    description: 'Award a visual achievement to one or more heroes, optionally bound to a tower.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        tower: { type: 'string', enum: ['GENESIS', 'FIRE', 'AIR', 'EARTH', 'WATER'] },
        badgeIcon: { type: 'string', default: '🏆' },
        imageUrl: { type: 'string' },
        rarity: { type: 'string', enum: ['COMMON', 'RARE', 'EPIC', 'MYTHIC'] },
        recipientHeroIds: { type: 'array', items: { type: 'string' } },
        awardedByName: { type: 'string' },
        noteRef: { type: 'string' },
      },
      required: ['title', 'description', 'recipientHeroIds'],
    },
  },
  {
    name: 'list_tower_assets',
    description: 'List showcase media assets attached to a tower.',
    inputSchema: {
      type: 'object',
      properties: { tower: { type: 'string' } },
      required: ['tower'],
    },
  },
  {
    name: 'attach_tower_asset',
    description: 'Attach a media URL (image/video/document) to a tower gallery.',
    inputSchema: {
      type: 'object',
      properties: {
        tower: { type: 'string' },
        title: { type: 'string' },
        url: { type: 'string' },
        description: { type: 'string' },
        kind: { type: 'string', enum: ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT'] },
        thumbnailUrl: { type: 'string' },
        mediaAssetId: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['tower', 'title', 'url'],
    },
  },
];

export function syncToolsWithOpenApi(
  tools: McpToolDefinition[],
  openApiDoc?: OpenAPIObject | null,
): { tools: McpToolDefinition[]; report: SwaggerMcpSyncReport } {
  const schemas = (openApiDoc?.components?.schemas ?? {}) as Record<string, any>;
  const syncedTools: string[] = [];
  const missingSchemas: string[] = [];

  const cloned = tools.map((tool) => {
    const nextTool: McpToolDefinition = {
      ...tool,
      inputSchema: {
        ...tool.inputSchema,
        properties: { ...tool.inputSchema.properties },
        required: tool.inputSchema.required ? [...tool.inputSchema.required] : undefined,
      },
    };

    if (!tool.swaggerDto) return nextTool;
    const dtoSchema = schemas[tool.swaggerDto];
    if (!dtoSchema || typeof dtoSchema !== 'object') {
      missingSchemas.push(tool.swaggerDto);
      return nextTool;
    }

    const dtoProps = (dtoSchema.properties ?? {}) as Record<string, any>;
    for (const [propKey, propMeta] of Object.entries(nextTool.inputSchema.properties)) {
      const swaggerProp = dtoProps[propKey];
      if (!swaggerProp) continue;
      nextTool.inputSchema.properties[propKey] = {
        ...propMeta,
        ...(swaggerProp.description ? { description: swaggerProp.description } : {}),
        ...(Array.isArray(swaggerProp.enum) ? { enum: swaggerProp.enum } : {}),
        ...(swaggerProp.default !== undefined && propMeta.default === undefined
          ? { default: swaggerProp.default }
          : {}),
      };
    }

    syncedTools.push(tool.name);
    return nextTool;
  });

  return {
    tools: cloned,
    report: {
      syncedTools,
      missingSchemas: Array.from(new Set(missingSchemas)),
      syncedAt: new Date().toISOString(),
    },
  };
}
