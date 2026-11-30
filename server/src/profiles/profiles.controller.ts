import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Optional,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/auth-context.middleware';
import { AuthService, IssueProfileTokenDto } from '../auth/auth.service';
import { ProfilesService, RegisterProfileDto, UpdateProfileSeasonsDto } from './profiles.service';

@ApiTags('profiles')
@Controller('profiles')
export class ProfilesController {
  constructor(
    private readonly profilesService: ProfilesService,
    @Optional() private readonly authService?: AuthService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List user, admin, and AI agent profiles' })
  findAll() {
    return this.profilesService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Create or update a user/admin/agent profile by handle' })
  @ApiBody({ type: RegisterProfileDto })
  create(@Body() dto: RegisterProfileDto, @Req() req?: AuthenticatedRequest) {
    if (dto.isAdmin && req?.authProfile && !req.authProfile.isAdmin) {
      throw new ForbiddenException('Только администратор может назначать права администратора.');
    }
    return this.profilesService.create(dto);
  }

  @Patch(':id/seasons')
  @ApiOperation({ summary: 'Update Lemon Seasons credentials for a profile' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: UpdateProfileSeasonsDto })
  updateSeasonsCredentials(
    @Param('id') id: string,
    @Body() dto: UpdateProfileSeasonsDto,
  ) {
    return this.profilesService.updateSeasonsCredentials(id, dto);
  }

  @Get(':id/tokens')
  @ApiOperation({ summary: 'List API tokens metadata for a profile' })
  @ApiParam({ name: 'id' })
  listTokens(@Param('id') id: string, @Req() req?: AuthenticatedRequest) {
    if (req?.authProfile && !req.authProfile.isAdmin && req.authProfile.id !== id) {
      throw new ForbiddenException('Нет прав на просмотр токенов другого профиля.');
    }
    return this.authService!.listTokens(id);
  }

  @Post(':id/tokens')
  @ApiOperation({ summary: 'Issue a new persistent API token' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: IssueProfileTokenDto })
  issueToken(
    @Param('id') id: string,
    @Body() dto: IssueProfileTokenDto,
    @Req() req?: AuthenticatedRequest,
  ) {
    if (req?.authProfile && !req.authProfile.isAdmin && req.authProfile.id !== id) {
      throw new ForbiddenException('Нет прав на выпуск токена для другого профиля.');
    }
    return this.authService!.issueToken(id, dto);
  }

  @Delete(':id/tokens/:tokenId')
  @ApiOperation({ summary: 'Revoke a profile API token' })
  @ApiParam({ name: 'id' })
  @ApiParam({ name: 'tokenId' })
  revokeToken(
    @Param('id') id: string,
    @Param('tokenId') tokenId: string,
    @Req() req?: AuthenticatedRequest,
  ) {
    if (req?.authProfile && !req.authProfile.isAdmin && req.authProfile.id !== id) {
      throw new ForbiddenException('Нет прав на отзыв токена другого профиля.');
    }
    return this.authService!.revokeToken(id, tokenId);
  }
}
