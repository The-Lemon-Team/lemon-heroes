import { Controller, Get, Headers, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from './auth-context.middleware';
import { AuthService } from './auth.service';

@ApiTags('auth')
@ApiBearerAuth()
@ApiHeader({ name: 'x-api-key', required: false, description: 'Profile or admin API token' })
@ApiHeader({ name: 'x-profile-id', required: false, description: 'Active profile UUID' })
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  @ApiOperation({ summary: 'Return resolved caller profile and admin status' })
  async getMe(
    @Req() req: AuthenticatedRequest,
    @Headers('x-profile-id') headerProfileId?: string,
  ) {
    if (req.authProfile) {
      return {
        authenticated: true,
        via: 'token',
        profile: {
          id: req.authProfile.id,
          handle: req.authProfile.handle,
          displayName: req.authProfile.displayName,
          avatarIcon: req.authProfile.avatarIcon,
          playerType: req.authProfile.playerType,
          isAdmin: req.authProfile.isAdmin,
          defaultFeedSlug: req.authProfile.defaultFeedSlug,
        },
        token: {
          id: req.authProfile.tokenId,
          label: req.authProfile.tokenLabel,
          tokenPrefix: req.authProfile.tokenPrefix,
          scopes: req.authProfile.scopes,
        },
      };
    }

    const explicitId = (headerProfileId || '').trim();
    const profile = explicitId ? await this.authService.getProfileById(explicitId) : null;
    return {
      authenticated: false,
      via: explicitId ? 'x-profile-id' : 'anonymous',
      profile,
    };
  }
}
