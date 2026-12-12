import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { HeroesModule } from '../heroes/heroes.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { ShowcaseModule } from '../showcase/showcase.module';
import { SocialModule } from '../social/social.module';
import { TowersModule } from '../towers/towers.module';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';

@Module({
  imports: [HeroesModule, ShowcaseModule, CardsModule, PortfolioModule, SocialModule, TowersModule],
  controllers: [McpController],
  providers: [McpService],
  exports: [McpService],
})
export class McpModule {}
