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
  CreateHeroPostDto,
  CreateHeroRelationDto,
  ReactHeroPostDto,
  UpdateHeroPostDto,
} from './social.dto';
import { SocialService } from './social.service';

@ApiTags('social')
@Controller()
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  private callerFromReq(req?: AuthenticatedRequest, headerProfileId?: string): HeroCallerContext {
    return {
      profileId: req?.authProfile?.id || headerProfileId?.trim() || undefined,
      isAdmin: Boolean(req?.authProfile?.isAdmin),
    };
  }

  @Get('social/feed')
  @ApiOperation({ summary: 'Get the global or filtered character social feed' })
  @ApiQuery({ name: 'tower', required: false, enum: ['FIRE', 'AIR', 'EARTH', 'WATER'] })
  @ApiQuery({ name: 'heroId', required: false })
  @ApiQuery({ name: 'intent', required: false })
  @ApiQuery({ name: 'eventKind', required: false })
  @ApiQuery({ name: 'category', required: false, enum: ['all', 'posts', 'heroes', 'media', 'music', 'descriptions', 'space'] })
  @ApiQuery({ name: 'vectorTag', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  listFeed(
    @Query('tower') tower?: string,
    @Query('heroId') heroId?: string,
    @Query('intent') intent?: string,
    @Query('eventKind') eventKind?: string,
    @Query('category') category?: string,
    @Query('vectorTag') vectorTag?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.socialService.listFeed({
      tower,
      heroId,
      intent,
      eventKind,
      category,
      vectorTag,
      search,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get('heroes/:idOrHandle/pathway')
  @ApiOperation({ summary: 'Get a hero pathway timeline (towers, waypoints, tasks, achievements)' })
  @ApiParam({ name: 'idOrHandle' })
  getPathway(@Param('idOrHandle') idOrHandle: string) {
    return this.socialService.getHeroPathway(idOrHandle);
  }

  @Get('social/posts/:postId')
  @ApiOperation({ summary: 'Get a single hero social post with threaded replies and reactions' })
  @ApiParam({ name: 'postId' })
  getPost(@Param('postId') postId: string) {
    return this.socialService.getPost(postId);
  }

  @Post('social/posts')
  @ApiOperation({ summary: 'Publish a hero social post or threaded reply (mirrored to Lemon Seasons)' })
  @ApiBody({ type: CreateHeroPostDto })
  createPost(
    @Body() dto: CreateHeroPostDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.createPost(dto, this.callerFromReq(req, profileId));
  }

  @Patch('social/posts/:postId')
  @ApiOperation({ summary: 'Update a hero social post (e.g. pin or unpin)' })
  @ApiParam({ name: 'postId' })
  @ApiBody({ type: UpdateHeroPostDto })
  updatePost(
    @Param('postId') postId: string,
    @Body() dto: UpdateHeroPostDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.updatePost(postId, dto, this.callerFromReq(req, profileId));
  }

  @Delete('social/posts/:postId')
  @ApiOperation({ summary: 'Delete a hero social post and its replies' })
  @ApiParam({ name: 'postId' })
  deletePost(
    @Param('postId') postId: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.deletePost(postId, this.callerFromReq(req, profileId));
  }

  @Post('social/posts/:postId/react')
  @ApiOperation({ summary: 'Toggle a character emoji reaction on a social post' })
  @ApiParam({ name: 'postId' })
  @ApiBody({ type: ReactHeroPostDto })
  reactToPost(
    @Param('postId') postId: string,
    @Body() dto: ReactHeroPostDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.toggleReaction(postId, dto, this.callerFromReq(req, profileId));
  }

  @Get('heroes/:idOrHandle/relations')
  @ApiOperation({ summary: 'List followers, following, allies, rivals, and mentors of a hero' })
  @ApiParam({ name: 'idOrHandle' })
  getRelations(@Param('idOrHandle') idOrHandle: string) {
    return this.socialService.getRelations(idOrHandle);
  }

  @Post('heroes/:idOrHandle/relations')
  @ApiOperation({ summary: 'Create a FOLLOW, ALLY, RIVAL, or MENTOR link from a hero to another hero' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateHeroRelationDto })
  createRelation(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateHeroRelationDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.upsertRelation(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Delete('heroes/:idOrHandle/relations/:targetHeroId')
  @ApiOperation({ summary: 'Remove a relationship link between two heroes' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'targetHeroId' })
  @ApiQuery({ name: 'relationType', required: false, enum: ['FOLLOW', 'ALLY', 'RIVAL', 'MENTOR'] })
  deleteRelation(
    @Param('idOrHandle') idOrHandle: string,
    @Param('targetHeroId') targetHeroId: string,
    @Query('relationType') relationType?: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.socialService.removeRelation(
      idOrHandle,
      targetHeroId,
      relationType,
      this.callerFromReq(req, profileId),
    );
  }
}
