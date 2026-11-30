import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { HeroesModule } from '../heroes/heroes.module';
import { SocialModule } from '../social/social.module';
import { ShowcaseController } from './showcase.controller';
import { ShowcaseService } from './showcase.service';

@Module({
  imports: [HeroesModule, CardsModule, SocialModule],
  controllers: [ShowcaseController],
  providers: [ShowcaseService],
  exports: [ShowcaseService],
})
export class ShowcaseModule {}
