import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AttachTowerAssetDto, AwardTowerAchievementDto } from './towers.dto';
import { TowersService } from './towers.service';

@ApiTags('towers')
@Controller()
export class TowersController {
  constructor(private readonly towers: TowersService) {}

  @Get('towers')
  @ApiOperation({ summary: 'List tower social profiles with hero/achievement/asset counts' })
  listTowers() {
    return this.towers.listTowers();
  }

  @Get('towers/:slugOrElement/achievements')
  @ApiOperation({ summary: 'List achievements of a tower' })
  @ApiParam({ name: 'slugOrElement', example: 'genesis' })
  listTowerAchievements(@Param('slugOrElement') slugOrElement: string) {
    return this.towers.listAchievements({ tower: slugOrElement });
  }

  @Post('towers/:slugOrElement/achievements')
  @ApiOperation({ summary: 'Award an achievement on a tower' })
  @ApiParam({ name: 'slugOrElement', example: 'genesis' })
  @ApiBody({ type: AwardTowerAchievementDto })
  awardTowerAchievement(
    @Param('slugOrElement') slugOrElement: string,
    @Body() dto: AwardTowerAchievementDto,
  ) {
    return this.towers.awardAchievement({
      ...dto,
      towerElement: slugOrElement.toUpperCase() as AwardTowerAchievementDto['towerElement'],
    });
  }

  @Get('towers/:slugOrElement/assets')
  @ApiOperation({ summary: 'List tower showcase assets' })
  @ApiParam({ name: 'slugOrElement', example: 'fire' })
  listTowerAssets(@Param('slugOrElement') slugOrElement: string) {
    return this.towers.listAssets(slugOrElement);
  }

  @Post('towers/:slugOrElement/assets')
  @ApiOperation({ summary: 'Attach a media asset to a tower' })
  @ApiParam({ name: 'slugOrElement', example: 'fire' })
  @ApiBody({ type: AttachTowerAssetDto })
  attachTowerAsset(
    @Param('slugOrElement') slugOrElement: string,
    @Body() dto: AttachTowerAssetDto,
  ) {
    return this.towers.attachAsset(slugOrElement, dto);
  }

  @Delete('towers/:slugOrElement/assets/:assetId')
  @ApiOperation({ summary: 'Remove a tower asset' })
  deleteTowerAsset(
    @Param('slugOrElement') slugOrElement: string,
    @Param('assetId') assetId: string,
  ) {
    return this.towers.deleteAsset(slugOrElement, assetId);
  }

  @Get('towers/:slugOrElement')
  @ApiOperation({ summary: 'Get a tower social profile: heroes, achievements and assets' })
  @ApiParam({ name: 'slugOrElement', example: 'earth' })
  getTower(@Param('slugOrElement') slugOrElement: string) {
    return this.towers.getTower(slugOrElement);
  }

  @Get('achievements')
  @ApiOperation({ summary: 'List achievements, optionally filtered by hero or tower' })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'tower', required: false, enum: ['GENESIS', 'FIRE', 'AIR', 'EARTH', 'WATER'] })
  listAchievements(
    @Query('heroId') heroId?: string,
    @Query('tower') tower?: string,
  ) {
    return this.towers.listAchievements({ heroId, tower });
  }

  @Post('achievements')
  @ApiOperation({ summary: 'Award an achievement to one or more heroes' })
  @ApiBody({ type: AwardTowerAchievementDto })
  awardAchievement(@Body() dto: AwardTowerAchievementDto) {
    return this.towers.awardAchievement(dto);
  }
}
