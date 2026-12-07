import { Module } from '@nestjs/common';
import { PayoutsController } from './payouts.controller';
import { PayoutsService } from './payouts.service';
import {
  PAYOUT_TRANSFER_PROVIDER,
  createPayoutTransferProvider,
} from './transfer-provider';

@Module({
  controllers: [PayoutsController],
  providers: [
    PayoutsService,
    {
      provide: PAYOUT_TRANSFER_PROVIDER,
      useFactory: createPayoutTransferProvider,
    },
  ],
  exports: [PayoutsService],
})
export class PayoutsModule {}
