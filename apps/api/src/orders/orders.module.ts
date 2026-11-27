import { Module } from '@nestjs/common';
import { ChallengesCoreModule } from '../challenges/challenges-core.module';
import { PaymentsModule } from '../payments/payments.module';
import { OrdersMaintenance } from './orders-maintenance.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { WebhooksController } from './webhooks.controller';

@Module({
  imports: [PaymentsModule, ChallengesCoreModule],
  controllers: [OrdersController, WebhooksController],
  providers: [OrdersService, OrdersMaintenance],
  exports: [OrdersService],
})
export class OrdersModule {}
