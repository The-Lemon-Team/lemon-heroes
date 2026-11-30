import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AuthService, AuthenticatedProfile } from './auth.service';
import { extractProfileAuthToken } from './profile-token.utils';

export interface AuthenticatedRequest extends Request {
  authProfile?: AuthenticatedProfile;
}

@Injectable()
export class AuthContextMiddleware implements NestMiddleware {
  constructor(private readonly authService: AuthService) {}

  async use(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    const extracted = extractProfileAuthToken(req.headers);
    if (!extracted) {
      next();
      return;
    }

    const authenticated = await this.authService.resolveToken(extracted.token);
    if (!authenticated) {
      res.status(401).json({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Неверный, отозванный или просроченный токен доступа.',
      });
      return;
    }

    req.authProfile = authenticated;
    req.headers['x-profile-id'] = authenticated.id;
    next();
  }
}
