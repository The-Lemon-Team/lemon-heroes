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
import type { ArenaTower } from '@lemon/heroes-sdk';
import type { AuthenticatedRequest } from '../auth/auth-context.middleware';
import {
  CreateHeroDto,
  MatchActorsForTaskDto,
  UpdateHeroDto,
  UpsertActorSkillDto,
} from './heroes.dto';
import { HeroCallerContext, HeroesService } from './heroes.service';

@ApiTags('heroes')
@Controller('heroes')
export class HeroesController {
  constructor(private readonly heroesService: HeroesService) {}

  private callerFromReq(req?: AuthenticatedRequest, headerProfileId?: string): HeroCallerContext {
    return {
      profileId: req?.authProfile?.id || headerProfileId?.trim() || undefined,
      isAdmin: Boolean(req?.authProfile?.isAdmin),
    };
  }

  @Get()
  @ApiOperation({ summary: 'List Lemon Heroes characters with optional filters' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'guildRank', required: false, enum: ['INITIATE', 'ADEPT', 'VETERAN', 'MENTOR', 'MASTER'] })
  @ApiQuery({ name: 'isLead', required: false, type: Boolean })
  @ApiQuery({ name: 'skill', required: false })
  findAll(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('tower') tower?: string,
    @Query('guildRank') guildRank?: string,
    @Query('isLead') isLead?: string,
    @Query('skill') skill?: string,
  ) {
    return this.heroesService.findAll({
      category,
      search,
      tower,
      guildRank: guildRank as any,
      isLead,
      skill,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new hero profile card' })
  @ApiBody({ type: CreateHeroDto })
  create(
    @Body() dto: CreateHeroDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.createHero(dto, this.callerFromReq(req, profileId));
  }

  @Get('match')
  @ApiOperation({ summary: 'Recommend and rank heroes for a task based on skills and conditions' })
  @ApiQuery({ name: 'task', required: false })
  @ApiQuery({ name: 'skills', required: false })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  matchByQuery(
    @Query('task') task?: string,
    @Query('skills') skills?: string,
    @Query('tower') tower?: ArenaTower,
    @Query('limit') limit?: string,
  ) {
    const requiredSkills = skills
      ? skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    return this.heroesService.matchForTask({
      task,
      requiredSkills,
      tower,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('match')
  @ApiOperation({ summary: 'Match and rank heroes for a task or proposal using character skills' })
  @ApiBody({ type: MatchActorsForTaskDto })
  matchByBody(@Body() dto: MatchActorsForTaskDto) {
    return this.heroesService.matchForTask(dto);
  }

  @Get(':idOrHandle')
  @ApiOperation({ summary: 'Get a hero card by ID or handle' })
  @ApiParam({ name: 'idOrHandle' })
  findOne(@Param('idOrHandle') idOrHandle: string) {
    return this.heroesService.findOne(idOrHandle);
  }

  @Patch(':idOrHandle')
  @ApiOperation({ summary: 'Update a hero card' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: UpdateHeroDto })
  update(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: UpdateHeroDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.updateHero(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Delete(':idOrHandle')
  @ApiOperation({ summary: 'Delete a non-canonical hero card (or canonical if admin)' })
  @ApiParam({ name: 'idOrHandle' })
  remove(
    @Param('idOrHandle') idOrHandle: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.deleteHero(idOrHandle, this.callerFromReq(req, profileId));
  }

  @Get(':idOrHandle/skills')
  @ApiOperation({ summary: 'Get structured portfolio skills for a hero' })
  @ApiParam({ name: 'idOrHandle' })
  getSkills(@Param('idOrHandle') idOrHandle: string) {
    return this.heroesService.getSkills(idOrHandle);
  }

  @Post(':idOrHandle/skills')
  @ApiOperation({ summary: 'Add or update a portfolio skill on a hero' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: UpsertActorSkillDto })
  upsertSkill(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: UpsertActorSkillDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.upsertSkill(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Delete(':idOrHandle/skills/:skillId')
  @ApiOperation({ summary: 'Remove a skill from a hero portfolio' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'skillId' })
  deleteSkill(
    @Param('idOrHandle') idOrHandle: string,
    @Param('skillId') skillId: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.deleteSkill(idOrHandle, skillId, this.callerFromReq(req, profileId));
  }
}
