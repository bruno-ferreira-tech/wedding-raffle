import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { OrdersMaintenance } from './orders-maintenance.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { WebhooksController } from './webhooks.controller';

@Module({
  imports: [PaymentsModule],
  controllers: [OrdersController, WebhooksController],
  providers: [OrdersService, OrdersMaintenance],
  exports: [OrdersService],
})
export class OrdersModule {}
