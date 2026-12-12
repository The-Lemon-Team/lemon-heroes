import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/auth-context.middleware';
import type { HeroCallerContext } from '../heroes/heroes.service';
import {
  CreatePortfolioItemDto,
  UpdatePortfolioItemDto,
  VALID_PORTFOLIO_WORK_TYPES,
} from './portfolio.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('portfolio')
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  private callerFromReq(req?: AuthenticatedRequest, headerProfileId?: string): HeroCallerContext {
    return {
      profileId: req?.authProfile?.id || headerProfileId?.trim() || undefined,
      isAdmin: Boolean(req?.authProfile?.isAdmin),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List hero portfolio works linked to one or more skills' })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'skillId', required: false })
  @ApiQuery({ name: 'workType', required: false, enum: VALID_PORTFOLIO_WORK_TYPES })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'era', required: false })
  @ApiQuery({ name: 'featured', required: false, type: Boolean })
  @ApiQuery({ name: 'synergyOnly', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false })
  list(
    @Query('heroId') heroId?: string,
    @Query('skillId') skillId?: string,
    @Query('workType') workType?: string,
    @Query('tower') tower?: string,
    @Query('era') era?: string,
    @Query('featured') featured?: string,
    @Query('synergyOnly') synergyOnly?: string,
    @Query('search') search?: string,
  ) {
    return this.portfolioService.listPortfolio({
      heroId,
      skillId,
      workType,
      tower,
      era,
      featured: featured === 'true',
      synergyOnly: synergyOnly === 'true',
      search,
    });
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get a single portfolio work by ID or slug' })
  @ApiParam({ name: 'idOrSlug' })
  getOne(@Param('idOrSlug') idOrSlug: string) {
    return this.portfolioService.getPortfolioItem(idOrSlug);
  }

  @Post()
  @ApiOperation({ summary: 'Create a portfolio work attached to hero skills and optional showcase assets' })
  @ApiBody({ type: CreatePortfolioItemDto })
  create(
    @Body() dto: CreatePortfolioItemDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.portfolioService.createPortfolioItem(dto, this.callerFromReq(req, profileId));
  }

  @Patch(':idOrSlug')
  @ApiOperation({ summary: 'Update a portfolio work' })
  @ApiParam({ name: 'idOrSlug' })
  @ApiBody({ type: UpdatePortfolioItemDto })
  update(
    @Param('idOrSlug') idOrSlug: string,
    @Body() dto: UpdatePortfolioItemDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.portfolioService.updatePortfolioItem(
      idOrSlug,
      dto,
      this.callerFromReq(req, profileId),
    );
  }

  @Delete(':idOrSlug')
  @ApiOperation({ summary: 'Delete a portfolio work' })
  @ApiParam({ name: 'idOrSlug' })
  remove(
    @Param('idOrSlug') idOrSlug: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.portfolioService.deletePortfolioItem(idOrSlug, this.callerFromReq(req, profileId));
  }
}
