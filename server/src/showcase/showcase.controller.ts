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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/auth-context.middleware';
import type { HeroCallerContext } from '../heroes/heroes.service';
import type { UploadedBinaryFile } from '../media/media.controller';
import {
  CreateCharacterViewNoteDto,
  CreateShowcaseAssetDto,
  CreateShowcaseAssetsBatchDto,
  SetCharacterAvatarDto,
  UpdateShowcaseAssetDto,
} from './showcase.dto';
import { ShowcaseService } from './showcase.service';

@ApiTags('showcase')
@Controller('heroes')
export class ShowcaseController {
  constructor(private readonly showcaseService: ShowcaseService) {}

  private callerFromReq(req?: AuthenticatedRequest, headerProfileId?: string): HeroCallerContext {
    return {
      profileId: req?.authProfile?.id || headerProfileId?.trim() || undefined,
      isAdmin: Boolean(req?.authProfile?.isAdmin),
    };
  }

  @Get(':idOrHandle/showcase')
  @ApiOperation({ summary: 'Get Hero Showcase (assets, worldview posts, cards, relations, vectors, and Seasons feed)' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiQuery({ name: 'slot', required: false, enum: ['HERO_BANNER', 'ATTENTION_HOOK', 'VECTOR_EXAMPLE', 'DECISION_CARD', 'GALLERY'] })
  @ApiQuery({ name: 'intent', required: false, enum: ['showcase', 'support', 'counter', 'paradox', 'summary'] })
  @ApiQuery({ name: 'vectorTag', required: false })
  @ApiQuery({ name: 'includeSeasons', required: false, type: Boolean })
  getShowcase(
    @Param('idOrHandle') idOrHandle: string,
    @Query('slot') slot?: string,
    @Query('intent') intent?: string,
    @Query('vectorTag') vectorTag?: string,
    @Query('includeSeasons') includeSeasons?: string,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.getShowcase(idOrHandle, {
      slot,
      intent,
      vectorTag,
      includeSeasons: includeSeasons === 'true',
      profileId,
    });
  }

  @Post(':idOrHandle/showcase/assets')
  @ApiOperation({ summary: 'Add or upload an asset into a hero Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateShowcaseAssetDto })
  addAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateShowcaseAssetDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.addAsset(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Post(':idOrHandle/showcase/assets/batch')
  @ApiOperation({ summary: 'Upload or attach multiple assets at once into a hero Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateShowcaseAssetsBatchDto })
  addAssetsBatch(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateShowcaseAssetsBatchDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.addAssetsBatch(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Patch(':idOrHandle/showcase/assets/:assetId')
  @ApiOperation({ summary: 'Update slot, intent, vectorTag, title, caption, prompt, or sortOrder of a Showcase asset' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'assetId' })
  @ApiBody({ type: UpdateShowcaseAssetDto })
  updateAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Param('assetId') assetId: string,
    @Body() dto: UpdateShowcaseAssetDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.updateAsset(
      idOrHandle,
      assetId,
      dto,
      this.callerFromReq(req, profileId),
    );
  }

  @Delete(':idOrHandle/showcase/assets/:assetId')
  @ApiOperation({ summary: 'Remove an asset from a hero Showcase store' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiParam({ name: 'assetId' })
  deleteAsset(
    @Param('idOrHandle') idOrHandle: string,
    @Param('assetId') assetId: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.deleteAsset(idOrHandle, assetId, this.callerFromReq(req, profileId));
  }

  @Post(':idOrHandle/views')
  @ApiOperation({ summary: 'Publish a character view/vector note synced to Lemon Seasons and social feed' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: CreateCharacterViewNoteDto })
  createViewNote(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: CreateCharacterViewNoteDto,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.createViewNote(idOrHandle, dto, this.callerFromReq(req, profileId));
  }

  @Post(':idOrHandle/avatar')
  @ApiOperation({ summary: 'Upload or assign a real PNG/JPG/WebP avatar image' })
  @ApiParam({ name: 'idOrHandle' })
  @ApiBody({ type: SetCharacterAvatarDto })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  setAvatar(
    @Param('idOrHandle') idOrHandle: string,
    @Body() dto: SetCharacterAvatarDto,
    @UploadedFile() file?: UploadedBinaryFile,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.setCharacterAvatar(
      idOrHandle,
      dto,
      file,
      this.callerFromReq(req, profileId),
    );
  }

  @Delete(':idOrHandle/avatar')
  @ApiOperation({ summary: 'Delete custom avatar image and revert hero to default SVG avatar' })
  @ApiParam({ name: 'idOrHandle' })
  deleteAvatar(
    @Param('idOrHandle') idOrHandle: string,
    @Req() req?: AuthenticatedRequest,
    @Headers('x-profile-id') profileId?: string,
  ) {
    return this.showcaseService.deleteCharacterAvatar(
      idOrHandle,
      this.callerFromReq(req, profileId),
    );
  }
}
