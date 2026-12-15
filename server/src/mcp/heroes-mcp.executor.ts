export interface HeroesMcpBackend {
  listHeroes(query?: {
    category?: string;
    tower?: string;
    specialization?: string;
    workMode?: string;
    guildRank?: string;
    skill?: string;
    search?: string;
    isLead?: string;
  }): Promise<any>;
  getHero(actor: string): Promise<any>;
  createHero(dto: Record<string, any>): Promise<any>;
  updateHero(actor: string, dto: Record<string, any>): Promise<any>;
  matchForTask(dto: Record<string, any>): Promise<any>;
  upsertSkill(actor: string, dto: Record<string, any>): Promise<any>;
  deleteSkill(actor: string, skillId: string): Promise<any>;
  getShowcase(
    actor: string,
    query?: { slot?: string; intent?: string; vectorTag?: string; includeSeasons?: string },
  ): Promise<any>;
  setAvatar(actor: string, dto: Record<string, any>): Promise<any>;
  deleteAvatar(actor: string): Promise<any>;
  addAsset(actor: string, dto: Record<string, any>): Promise<any>;
  addAssetsBatch(actor: string, dto: Record<string, any>): Promise<any>;
  updateAsset(actor: string, assetId: string, dto: Record<string, any>): Promise<any>;
  deleteAsset(actor: string, assetId: string): Promise<any>;
  postView(actor: string, dto: Record<string, any>): Promise<any>;
  listStudioPrompts(query?: { heroId?: string; search?: string }): Promise<any>;
  listCards(query?: Record<string, any>): Promise<any>;
  createCard(dto: Record<string, any>): Promise<any>;
  updateCard(cardId: string, dto: Record<string, any>): Promise<any>;
  listPortfolio(query?: Record<string, any>): Promise<any>;
  createPortfolioItem(dto: Record<string, any>): Promise<any>;
  updatePortfolioItem(itemId: string, dto: Record<string, any>): Promise<any>;
  deletePortfolioItem(itemId: string): Promise<any>;
  listFeed(query?: Record<string, any>): Promise<any>;
  createPost(dto: Record<string, any>): Promise<any>;
  reactPost(postId: string, dto: Record<string, any>): Promise<any>;
  getRelations(hero: string): Promise<any>;
  addRelation(hero: string, dto: Record<string, any>): Promise<any>;
  removeRelation(hero: string, targetHeroId: string, relationType?: string): Promise<any>;
  listTowers(): Promise<any>;
  getTower(tower: string): Promise<any>;
  listAchievements(query?: { heroId?: string; tower?: string }): Promise<any>;
  awardAchievement(dto: Record<string, any>): Promise<any>;
  listTowerAssets(tower: string): Promise<any>;
  attachTowerAsset(tower: string, dto: Record<string, any>): Promise<any>;
}

export async function executeHeroesMcpTool(
  backend: HeroesMcpBackend,
  name: string,
  args: Record<string, any> = {},
): Promise<unknown> {
  switch (name) {
    case 'list_actors': {
      const heroes = await backend.listHeroes({
        category: args.category ? String(args.category) : undefined,
        tower: args.tower ? String(args.tower) : undefined,
        specialization: args.specialization ? String(args.specialization) : undefined,
        workMode: args.workMode ? String(args.workMode) : undefined,
        guildRank: args.guildRank ? String(args.guildRank) : undefined,
        skill: args.skill ? String(args.skill) : undefined,
        search: args.search ? String(args.search) : undefined,
        isLead: args.isLead !== undefined ? String(Boolean(args.isLead)) : undefined,
      });
      if (!args.compact || !Array.isArray(heroes)) return heroes;
      return heroes.map((h: any) => ({
        id: h.id,
        handle: h.handle,
        name: h.name,
        title: h.title,
        category: h.category,
        tower: h.tower ?? null,
        specialization: h.specialization ?? null,
        secondarySpecializations: h.secondarySpecializations ?? [],
        workMode: h.workMode ?? null,
        guildRank: h.guildRank ?? 'INITIATE',
        rankLabel: h.rankLabel ?? null,
        avatarIcon: h.avatarIcon,
        avatarImageUrl: h.avatarImageUrl ?? null,
        accentColor: h.accentColor,
        era: h.era ?? null,
        isLead: Boolean(h.isLead),
      }));
    }

    case 'get_actor':
      return backend.getHero(String(args.actor || ''));

    case 'create_hero':
      return backend.createHero(args);

    case 'update_hero': {
      const { actor, ...dto } = args;
      return backend.updateHero(String(actor || ''), dto);
    }

    case 'match_actors_for_task':
      return backend.matchForTask({
        task: args.task ? String(args.task) : undefined,
        requiredSkills: Array.isArray(args.requiredSkills) ? args.requiredSkills : undefined,
        requiredConditions: Array.isArray(args.requiredConditions) ? args.requiredConditions : undefined,
        requiredSpecializations: Array.isArray(args.requiredSpecializations)
          ? args.requiredSpecializations
          : undefined,
        workMode: args.workMode ? String(args.workMode) : undefined,
        tower: args.tower ? String(args.tower) : undefined,
        limit: args.limit !== undefined ? Number(args.limit) : undefined,
      });

    case 'upsert_actor_skill': {
      const { actor, ...dto } = args;
      return backend.upsertSkill(String(actor || ''), dto);
    }

    case 'delete_actor_skill':
      return backend.deleteSkill(String(args.actor || ''), String(args.skillId || ''));

    case 'get_character_showcase':
      return backend.getShowcase(String(args.actor || ''), {
        slot: args.slot ? String(args.slot) : undefined,
        intent: args.intent ? String(args.intent) : undefined,
        vectorTag: args.vectorTag ? String(args.vectorTag) : undefined,
        includeSeasons: args.includeSeasons !== undefined ? String(Boolean(args.includeSeasons)) : undefined,
      });

    case 'set_character_avatar': {
      const { actor, ...dto } = args;
      return backend.setAvatar(String(actor || ''), dto);
    }

    case 'delete_character_avatar':
      return backend.deleteAvatar(String(args.actor || ''));

    case 'add_showcase_asset': {
      const { actor, ...dto } = args;
      return backend.addAsset(String(actor || ''), dto);
    }

    case 'add_showcase_assets_batch': {
      const { actor, ...dto } = args;
      return backend.addAssetsBatch(String(actor || ''), dto);
    }

    case 'update_showcase_asset': {
      const { actor, assetId, ...dto } = args;
      return backend.updateAsset(String(actor || ''), String(assetId || ''), dto);
    }

    case 'delete_showcase_asset':
      return backend.deleteAsset(String(args.actor || ''), String(args.assetId || ''));

    case 'post_character_view': {
      const { actor, ...dto } = args;
      return backend.postView(String(actor || ''), dto);
    }

    case 'list_studio_prompts':
      return backend.listStudioPrompts({
        heroId: args.heroId ? String(args.heroId) : undefined,
        search: args.search ? String(args.search) : undefined,
      });

    case 'list_hero_cards':
      return backend.listCards(args);

    case 'create_hero_card':
      return backend.createCard(args);

    case 'update_hero_card': {
      const { cardId, ...dto } = args;
      return backend.updateCard(String(cardId || ''), dto);
    }

    case 'list_hero_portfolio':
      return backend.listPortfolio({
        heroId: args.heroId ? String(args.heroId) : undefined,
        skillId: args.skillId ? String(args.skillId) : undefined,
        workType: args.workType ? String(args.workType) : undefined,
        tower: args.tower ? String(args.tower) : undefined,
        era: args.era ? String(args.era) : undefined,
        featured: args.featured !== undefined ? Boolean(args.featured) : undefined,
        synergyOnly: args.synergyOnly !== undefined ? Boolean(args.synergyOnly) : undefined,
        search: args.search ? String(args.search) : undefined,
      });

    case 'create_portfolio_item':
      return backend.createPortfolioItem(args);

    case 'update_portfolio_item': {
      const { itemId, ...dto } = args;
      return backend.updatePortfolioItem(String(itemId || ''), dto);
    }

    case 'delete_portfolio_item':
      return backend.deletePortfolioItem(String(args.itemId || ''));

    case 'list_hero_feed':
      return backend.listFeed(args);

    case 'create_hero_post':
      return backend.createPost(args);

    case 'react_hero_post': {
      const { postId, ...dto } = args;
      return backend.reactPost(String(postId || ''), dto);
    }

    case 'manage_hero_relation': {
      const action = String(args.action || 'list').toLowerCase();
      const hero = String(args.hero || '');
      if (action === 'add') {
        return backend.addRelation(hero, {
          targetHeroId: String(args.targetHeroId || ''),
          relationType: args.relationType,
          note: args.note,
        });
      }
      if (action === 'remove') {
        return backend.removeRelation(
          hero,
          String(args.targetHeroId || ''),
          args.relationType ? String(args.relationType) : undefined,
        );
      }
      return backend.getRelations(hero);
    }

    case 'list_towers':
      return backend.listTowers();

    case 'get_tower':
      return backend.getTower(String(args.tower || ''));

    case 'list_achievements':
      return backend.listAchievements({
        heroId: args.heroId ? String(args.heroId) : undefined,
        tower: args.tower ? String(args.tower) : undefined,
      });

    case 'award_achievement': {
      const { tower, ...dto } = args;
      return backend.awardAchievement({
        ...dto,
        ...(tower ? { towerElement: String(tower).toUpperCase() } : {}),
      });
    }

    case 'list_tower_assets':
      return backend.listTowerAssets(String(args.tower || ''));

    case 'attach_tower_asset': {
      const { tower, ...dto } = args;
      return backend.attachTowerAsset(String(tower || ''), dto);
    }

    default:
      throw new Error(`Unknown MCP tool '${name}'.`);
  }
}
