import { Global, Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { HeroesBusService } from './heroes-bus.service';

@Global()
@Module({
  controllers: [EventsController],
  providers: [HeroesBusService],
  exports: [HeroesBusService],
})
export class EventsModule {}
