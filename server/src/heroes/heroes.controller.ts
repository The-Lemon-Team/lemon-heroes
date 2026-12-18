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
  @ApiQuery({ name: 'specialization', required: false, enum: ['DEVELOPER', 'ARCHITECT', 'MANAGER', 'ANALYST', 'QA', 'DESIGNER', 'DEVOPS', 'WRITER', 'RND'] })
  @ApiQuery({ name: 'workMode', required: false, enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'] })
  @ApiQuery({ name: 'guildRank', required: false, enum: ['INITIATE', 'ADEPT', 'VETERAN', 'MENTOR', 'MASTER'] })
  @ApiQuery({ name: 'isLead', required: false, type: Boolean })
  @ApiQuery({ name: 'skill', required: false })
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'ARCHIVED', 'ALL'] })
  findAll(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('tower') tower?: string,
    @Query('specialization') specialization?: string,
    @Query('workMode') workMode?: string,
    @Query('guildRank') guildRank?: string,
    @Query('isLead') isLead?: string,
    @Query('skill') skill?: string,
    @Query('includeArchived') includeArchived?: string,
    @Query('status') status?: string,
  ) {
    return this.heroesService.findAll({
      category,
      search,
      tower,
      specialization,
      workMode,
      guildRank: guildRank as any,
      isLead,
      skill,
      includeArchived: includeArchived === 'true',
      status,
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
  @ApiOperation({ summary: 'Recommend and rank heroes for a task based on skills, specializations, and conditions' })
  @ApiQuery({ name: 'task', required: false })
  @ApiQuery({ name: 'skills', required: false })
  @ApiQuery({ name: 'specializations', required: false })
  @ApiQuery({ name: 'workMode', required: false, enum: ['LEAD', 'EXECUTOR', 'ADVISOR', 'REVIEWER'] })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  matchByQuery(
    @Query('task') task?: string,
    @Query('skills') skills?: string,
    @Query('specializations') specializations?: string,
    @Query('workMode') workMode?: string,
    @Query('tower') tower?: ArenaTower,
    @Query('limit') limit?: string,
  ) {
    const requiredSkills = skills
      ? skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const requiredSpecializations = specializations
      ? (specializations
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean) as any)
      : undefined;
    return this.heroesService.matchForTask({
      task,
      requiredSkills,
      requiredSpecializations,
      workMode: workMode as any,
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

  @Get(':idOrHandle/offboarding-summary')
  @ApiOperation({ summary: 'Preflight impact summary before archiving or purging a hero (XP, AP balances, portfolio, active zones)' })
  @ApiParam({ name: 'idOrHandle' })
  getOffboardingSummary(@Param('idOrHandle') idOrHandle: string) {
    return this.heroesService.getOffboardingSummary(idOrHandle);
  }

  @Get(':idOrHandle/relocation-preview')
  @ApiOperation({ summary: 'Preflight preview of relocating a hero to another tower (0% from unassigned/GENESIS, 40% contribution to old tower treasury on inter-tower switch)' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'toTower', required: true, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'waiveFee', required: false, type: Boolean })
  getRelocationPreview(
    @Param('idOrHandle') idOrHandle: string,
    @Query('toTower') toTower: string,
    @Query('waiveFee') waiveFee?: string,
  ) {
    return this.heroesService.getRelocationPreview(
      idOrHandle,
      toTower,
      waiveFee === 'true' || waiveFee === '1',
    );
  }

  @Post(':idOrHandle/archive')
  @ApiOperation({ summary: 'Soft-archive hero to Hall of Memory: preserves XP/portfolio, vacates Space zones, returns AP balances to Tower treasury' })
  @ApiParam({ name: 'idOrHandle' })
  archive(
    @Param('idOrHandle') idOrHandle: string,
    @Body() body?: { reason?: string },
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.archiveHero(idOrHandle, body?.reason, this.callerFromReq(req, profileId));
  }

  @Post(':idOrHandle/restore')
  @ApiOperation({ summary: 'Restore an archived hero from Hall of Memory back to ACTIVE status' })
  @ApiParam({ name: 'idOrHandle' })
  restore(
    @Param('idOrHandle') idOrHandle: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.restoreHero(idOrHandle, this.callerFromReq(req, profileId));
  }

  @Post(':idOrHandle/purge')
  @ApiOperation({ summary: 'Permanently purge a test hero: returns AP to acc:emitter, voids Space XP/zones, and deletes hero record' })
  @ApiParam({ name: 'idOrHandle' })
  purge(
    @Param('idOrHandle') idOrHandle: string,
    @Body() body?: { reason?: string },
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.purgeHero(idOrHandle, body?.reason, this.callerFromReq(req, profileId));
  }

  @Delete(':idOrHandle')
  @ApiOperation({ summary: 'Soft-archive hero by default (Hall of Memory), or permanently purge test hero with ?purge=true' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'purge', required: false, type: Boolean })
  @ApiQuery({ name: 'reason', required: false })
  remove(
    @Param('idOrHandle') idOrHandle: string,
    @Query('purge') purge?: string,
    @Query('reason') reason?: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.heroesService.deleteHero(idOrHandle, this.callerFromReq(req, profileId), {
      purge: purge === 'true',
      reason,
    });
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
