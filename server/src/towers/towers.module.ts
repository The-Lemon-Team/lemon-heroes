import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { SocialModule } from '../social/social.module';
import { TowersController } from './towers.controller';
import { TowersService } from './towers.service';

@Module({
  imports: [HeroesModule, SocialModule],
  controllers: [TowersController],
  providers: [TowersService],
  exports: [TowersService],
})
export class TowersModule {}
