import { Global, Module } from '@nestjs/common';
import { EVENT_BUS, eventBus } from './bus';
import { EventsController } from './events.controller';
import { PgRealtimeBridge } from './pg-realtime.bridge';

@Global()
@Module({
  controllers: [EventsController],
  providers: [{ provide: EVENT_BUS, useValue: eventBus }, PgRealtimeBridge],
  exports: [EVENT_BUS],
})
export class RealtimeModule {}
