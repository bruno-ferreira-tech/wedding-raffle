import { Module } from '@nestjs/common';
import { DrawModule } from '../draw/draw.module';
import { OrdersModule } from '../orders/orders.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [OrdersModule, DrawModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
