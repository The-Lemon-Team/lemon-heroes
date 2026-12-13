import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SpaceBridgeService } from './space-bridge.service';

@ApiTags('space-bridge')
@Controller('heroes/:idOrHandle/space')
export class SpaceBridgeController {
  constructor(private readonly spaceBridge: SpaceBridgeService) {}

  @Get('path')
  @ApiOperation({ summary: 'Get hero Heroic Path, active multi-zones, rewards, and XP summary from Lemon Space' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'epochId', required: false })
  getHeroPath(@Param('idOrHandle') idOrHandle: string, @Query('epochId') epochId?: string) {
    return this.spaceBridge.getHeroSpacePath(idOrHandle, { epochId });
  }

  @Get('progression')
  @ApiOperation({ summary: 'Get traceable XP Ledger, Level, Tower Mastery, and Skill usage from Lemon Space' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  getHeroProgression(@Param('idOrHandle') idOrHandle: string, @Query('limit') limit?: string) {
    return this.spaceBridge.getHeroSpaceProgression(idOrHandle, {
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('achievements')
  @ApiOperation({ summary: 'Get personal and group Achievement Grants emitted by Lemon Space for a hero' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'epochId', required: false })
  getHeroAchievements(@Param('idOrHandle') idOrHandle: string, @Query('epochId') epochId?: string) {
    return this.spaceBridge.getHeroSpaceAchievements(idOrHandle, { epochId });
  }
}
