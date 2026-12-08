import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { TowersController } from './towers.controller';
import { TowersService } from './towers.service';

@Module({
  imports: [HeroesModule],
  controllers: [TowersController],
  providers: [TowersService],
  exports: [TowersService],
})
export class TowersModule {}
