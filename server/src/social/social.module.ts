import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [HeroesModule],
  controllers: [SocialController],
  providers: [SocialService],
  exports: [SocialService],
})
export class SocialModule {}
