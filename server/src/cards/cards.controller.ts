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
import { CreateHeroCardDto, UpdateHeroCardDto } from './cards.dto';
import { CardsService } from './cards.service';

@ApiTags('cards')
@Controller('cards')
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  private callerFromReq(req?: AuthenticatedRequest, headerProfileId?: string): HeroCallerContext {
    return {
      profileId: req?.authProfile?.id || headerProfileId?.trim() || undefined,
      isAdmin: Boolean(req?.authProfile?.isAdmin),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List collectible/skin/decision hero cards' })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'cardType', required: false, enum: ['IDENTITY', 'SKIN', 'DECISION', 'ERA'] })
  @ApiQuery({ name: 'rarity', required: false, enum: ['COMMON', 'RARE', 'EPIC', 'MYTHIC'] })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'era', required: false })
  @ApiQuery({ name: 'search', required: false })
  list(
    @Query('heroId') heroId?: string,
    @Query('cardType') cardType?: string,
    @Query('rarity') rarity?: string,
    @Query('tower') tower?: string,
    @Query('era') era?: string,
    @Query('search') search?: string,
  ) {
    return this.cardsService.listCards({ heroId, cardType, rarity, tower, era, search });
  }

  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get a single hero card by ID or slug' })
  @ApiParam({ name: 'idOrSlug' })
  getOne(@Param('idOrSlug') idOrSlug: string) {
    return this.cardsService.getCard(idOrSlug);
  }

  @Post()
  @ApiOperation({ summary: 'Create or store a new hero card (identity, skin, era, or decision card)' })
  @ApiBody({ type: CreateHeroCardDto })
  create(
    @Body() dto: CreateHeroCardDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.cardsService.createCard(dto, this.callerFromReq(req, profileId));
  }

  @Patch(':idOrSlug')
  @ApiOperation({ summary: 'Update a stored hero card' })
  @ApiParam({ name: 'idOrSlug' })
  @ApiBody({ type: UpdateHeroCardDto })
  update(
    @Param('idOrSlug') idOrSlug: string,
    @Body() dto: UpdateHeroCardDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.cardsService.updateCard(idOrSlug, dto, this.callerFromReq(req, profileId));
  }

  @Delete(':idOrSlug')
  @ApiOperation({ summary: 'Delete a stored hero card' })
  @ApiParam({ name: 'idOrSlug' })
  remove(
    @Param('idOrSlug') idOrSlug: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.cardsService.deleteCard(idOrSlug, this.callerFromReq(req, profileId));
  }
}
