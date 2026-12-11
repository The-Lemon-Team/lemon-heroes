import { Module } from '@nestjs/common';
import { BoardNotificationsProvider } from './board-notifications.provider';
import { NativeNotificationsProvider } from './native-notifications.provider';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [NativeNotificationsProvider, BoardNotificationsProvider, NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
