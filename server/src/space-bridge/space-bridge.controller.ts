import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SpaceBridgeService } from './space-bridge.service';

@ApiTags('space-bridge')
@Controller()
export class SpaceBridgeController {
  constructor(private readonly spaceBridge: SpaceBridgeService) {}

  @Get('space/presence')
  @ApiOperation({
    summary: 'Get global Lemon Space presence map (all heroes, active zones, stations, waypoints) enriched with hero profiles',
  })
  @ApiQuery({ name: 'zoneId', required: false })
  @ApiQuery({ name: 'towerElement', required: false })
  @ApiQuery({ name: 'epochId', required: false })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getSpacePresenceMap(
    @Query('zoneId') zoneId?: string,
    @Query('towerElement') towerElement?: string,
    @Query('epochId') epochId?: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.spaceBridge.getSpacePresenceMap({
      zoneId,
      towerElement,
      epochId,
      includeTest: includeTest === 'true',
    });
  }

  @Get('heroes/:idOrHandle/space/path')
  @ApiOperation({ summary: 'Get hero Heroic Path, active multi-zones, rewards, and XP summary from Lemon Space' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'epochId', required: false })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getHeroPath(
    @Param('idOrHandle') idOrHandle: string,
    @Query('epochId') epochId?: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.spaceBridge.getHeroSpacePath(idOrHandle, {
      epochId,
      includeTest: includeTest === 'true',
    });
  }

  @Get('heroes/:idOrHandle/space/zones')
  @ApiOperation({ summary: 'Get current active zones of a specific hero in Lemon Space' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getHeroZones(
    @Param('idOrHandle') idOrHandle: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.spaceBridge.getHeroSpaceZones(idOrHandle, {
      includeTest: includeTest === 'true',
    });
  }

  @Get('heroes/:idOrHandle/space/progression')
  @ApiOperation({ summary: 'Get traceable XP Ledger, Level, Tower Mastery, and Skill usage from Lemon Space' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getHeroProgression(
    @Param('idOrHandle') idOrHandle: string,
    @Query('limit') limit?: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.spaceBridge.getHeroSpaceProgression(idOrHandle, {
      limit: limit ? Number(limit) : undefined,
      includeTest: includeTest === 'true',
    });
  }

  @Get('heroes/:idOrHandle/space/achievements')
  @ApiOperation({ summary: 'Get personal and group Achievement Grants emitted by Lemon Space for a hero' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'epochId', required: false })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getHeroAchievements(
    @Param('idOrHandle') idOrHandle: string,
    @Query('epochId') epochId?: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.spaceBridge.getHeroSpaceAchievements(idOrHandle, {
      epochId,
      includeTest: includeTest === 'true',
    });
  }
}
