import { Global, Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthContextMiddleware } from './auth-context.middleware';
import { AuthService } from './auth.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthContextMiddleware],
  exports: [AuthService, AuthContextMiddleware],
})
export class AuthModule {}
