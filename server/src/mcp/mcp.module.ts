import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { HeroesModule } from '../heroes/heroes.module';
import { ShowcaseModule } from '../showcase/showcase.module';
import { SocialModule } from '../social/social.module';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';

@Module({
  imports: [HeroesModule, ShowcaseModule, CardsModule, SocialModule],
  controllers: [McpController],
  providers: [McpService],
  exports: [McpService],
})
export class McpModule {}
