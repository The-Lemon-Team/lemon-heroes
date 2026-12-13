import { Injectable, Logger } from '@nestjs/common';
import { computeLevelFromXp, suggestGuildRankFromLevel } from '@lemon/contracts';
import {
  HeroAchievementsResponseDto,
  HeroProgressionDto,
  HeroicPathResponseDto,
  SpaceSdkClient,
} from '@lemon/space-sdk';
import { HeroesService } from '../heroes/heroes.service';

export interface SpaceBridgeStatus {
  baseUrl: string;
  spaceConnected: boolean;
  error?: string;
}

@Injectable()
export class SpaceBridgeService {
  private readonly logger = new Logger(SpaceBridgeService.name);
  private readonly baseUrl: string;
  private readonly client: SpaceSdkClient;

  constructor(private readonly heroesService: HeroesService) {
    this.baseUrl = (
      process.env.LEMON_SPACE_API_URL || 'http://127.0.0.1:3040/api/space'
    ).replace(/\/+$/, '');
    this.client = new SpaceSdkClient({
      baseUrl: this.baseUrl,
      timeoutMs: Number(process.env.LEMON_SPACE_TIMEOUT_MS || 2500),
    });
  }

  private async resolveCanonicalActorId(idOrHandle: string): Promise<string> {
    try {
      const hero = await this.heroesService.findOne(idOrHandle);
      return hero.id;
    } catch {
      return idOrHandle.trim();
    }
  }

  async getHeroSpacePath(
    idOrHandle: string,
    query?: { epochId?: string },
  ): Promise<HeroicPathResponseDto & SpaceBridgeStatus> {
    const actorId = await this.resolveCanonicalActorId(idOrHandle);
    try {
      const data = await this.client.getHeroPath(actorId, query);
      return { ...data, baseUrl: this.baseUrl, spaceConnected: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.debug(`Space path unavailable for ${actorId}: ${msg}`);
      return {
        actorId,
        generatedAt: new Date().toISOString(),
        activeZones: [],
        points: [],
        rewards: [],
        achievements: [],
        progression: computeLevelFromXp(0),
        summary: {
          activeZonesCount: 0,
          totalWorkPoints: 0,
          completedPointsCount: 0,
          rewardsCount: 0,
          achievementsCount: 0,
          skillsUsedCount: 0,
          epochIds: [],
        },
        baseUrl: this.baseUrl,
        spaceConnected: false,
        error: msg,
      };
    }
  }

  async getHeroSpaceProgression(
    idOrHandle: string,
    query?: { limit?: number },
  ): Promise<HeroProgressionDto & SpaceBridgeStatus> {
    const actorId = await this.resolveCanonicalActorId(idOrHandle);
    try {
      const data = await this.client.getHeroProgression(actorId, query);
      return { ...data, baseUrl: this.baseUrl, spaceConnected: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.debug(`Space progression unavailable for ${actorId}: ${msg}`);
      const overall = computeLevelFromXp(0);
      return {
        actorId,
        overall,
        xpBreakdown: { fromPathPoints: 0, fromAchievements: 0 },
        byTower: {},
        bySkill: [],
        byEpoch: [],
        suggestedGuildRank: suggestGuildRankFromLevel(overall.level),
        xpLedger: [],
        baseUrl: this.baseUrl,
        spaceConnected: false,
        error: msg,
      };
    }
  }

  async getHeroSpaceAchievements(
    idOrHandle: string,
    query?: { epochId?: string },
  ): Promise<HeroAchievementsResponseDto & SpaceBridgeStatus> {
    const actorId = await this.resolveCanonicalActorId(idOrHandle);
    try {
      const data = await this.client.getHeroAchievements(actorId, query);
      return { ...data, baseUrl: this.baseUrl, spaceConnected: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.debug(`Space achievements unavailable for ${actorId}: ${msg}`);
      return {
        actorId,
        totalPoints: 0,
        totalCount: 0,
        byRarity: { COMMON: 0, RARE: 0, EPIC: 0, LEGENDARY: 0 },
        grants: [],
        definitionsCount: 0,
        baseUrl: this.baseUrl,
        spaceConnected: false,
        error: msg,
      };
    }
  }
}
