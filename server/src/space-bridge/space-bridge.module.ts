import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { SpaceBridgeController } from './space-bridge.controller';
import { SpaceBridgeService } from './space-bridge.service';

@Module({
  imports: [HeroesModule],
  controllers: [SpaceBridgeController],
  providers: [SpaceBridgeService],
  exports: [SpaceBridgeService],
})
export class SpaceBridgeModule {}
