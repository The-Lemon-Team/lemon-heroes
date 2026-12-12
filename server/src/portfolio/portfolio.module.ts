import { Module } from '@nestjs/common';
import { HeroesModule } from '../heroes/heroes.module';
import { MediaModule } from '../media/media.module';
import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';

@Module({
  imports: [HeroesModule, MediaModule],
  controllers: [PortfolioController],
  providers: [PortfolioService],
  exports: [PortfolioService],
})
export class PortfolioModule {}
