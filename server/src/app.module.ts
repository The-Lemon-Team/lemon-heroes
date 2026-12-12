import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthContextMiddleware } from './auth/auth-context.middleware';
import { AuthModule } from './auth/auth.module';
import { CardsModule } from './cards/cards.module';
import { DatabaseModule } from './database/database.module';
import { EventsModule } from './events/events.module';
import { HealthController } from './health/health.controller';
import { HeroesModule } from './heroes/heroes.module';
import { McpModule } from './mcp/mcp.module';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PortfolioModule } from './portfolio/portfolio.module';
import { ProfilesModule } from './profiles/profiles.module';
import { ShowcaseModule } from './showcase/showcase.module';
import { SocialModule } from './social/social.module';
import { TowersModule } from './towers/towers.module';

@Module({
  imports: [
    DatabaseModule,
    EventsModule,
    AuthModule,
    ProfilesModule,
    MediaModule,
    NotificationsModule,
    HeroesModule,
    CardsModule,
    PortfolioModule,
    SocialModule,
    ShowcaseModule,
    TowersModule,
    McpModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AuthContextMiddleware).forRoutes('*');
  }
}
