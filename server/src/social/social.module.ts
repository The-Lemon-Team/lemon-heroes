import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { FeedProjectorService } from './feed-projector.service';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';

@Module({
  imports: [HeroesModule],
  controllers: [SocialController],
  providers: [SocialService, FeedProjectorService],
  exports: [SocialService],
})
export class SocialModule {}
