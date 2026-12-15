import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { EconomyService } from './economy.service';

@ApiTags('economy')
@Controller('economy')
export class EconomyController {
  constructor(private readonly economy: EconomyService) {}

  @Get('towers')
  @ApiOperation({
    summary: 'List treasury balances for all towers (Genesis Emitter + 4 elemental towers) from Lemon Economy',
  })
  @ApiQuery({ name: 'refresh', required: false, type: Boolean })
  listTowerBalances(@Query('refresh') refresh?: string) {
    return this.economy.listTowerBalances({ refresh: refresh === 'true' });
  }

  @Get('towers/:slugOrElement')
  @ApiOperation({
    summary: 'Get treasury balances for a single tower by slug or element from Lemon Economy',
  })
  @ApiParam({ name: 'slugOrElement', example: 'fire' })
  @ApiQuery({ name: 'refresh', required: false, type: Boolean })
  getTowerBalance(
    @Param('slugOrElement') slugOrElement: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.economy.getTowerBalance(slugOrElement, { refresh: refresh === 'true' });
  }

  @Get('heroes/:actorId')
  @ApiOperation({
    summary: 'Get hero economy balances (verified, testDelta, effective) from Lemon Economy',
  })
  @ApiParam({ name: 'actorId', example: 'actor-berkhoven' })
  @ApiQuery({ name: 'includeTest', required: false, type: Boolean })
  getHeroBalance(
    @Param('actorId') actorId: string,
    @Query('includeTest') includeTest?: string,
  ) {
    return this.economy.getHeroBalance(actorId, { includeTest: includeTest === 'true' });
  }
}
