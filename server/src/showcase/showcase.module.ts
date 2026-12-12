import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { HeroesModule } from '../heroes/heroes.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { SocialModule } from '../social/social.module';
import { ShowcaseController } from './showcase.controller';
import { ShowcaseService } from './showcase.service';
import { StudioController } from './studio.controller';

@Module({
  imports: [HeroesModule, CardsModule, PortfolioModule, SocialModule],
  controllers: [ShowcaseController, StudioController],
  providers: [ShowcaseService],
  exports: [ShowcaseService],
})
export class ShowcaseModule {}
