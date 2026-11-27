import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { join } from 'node:path';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { ChallengesModule } from './challenges/challenges.module';
import { CommonModule } from './common/common.module';
import { DbModule } from './db/db.module';
import { EventsModule } from './events/events.module';
import { HealthController } from './health.controller';
import { NumbersModule } from './numbers/numbers.module';
import { OrdersModule } from './orders/orders.module';
import { PadrinhoModule } from './padrinho/padrinho.module';
import { PaymentsModule } from './payments/payments.module';
import { PayoutsModule } from './payouts/payouts.module';
import { RealtimeModule } from './realtime/realtime.module';
import { StateModule } from './state/state.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(__dirname, '..', '.env'),
    }),
    /**
     * Limite global por IP, generoso: num casamento muita gente sai pelo
     * mesmo IP do Wi-Fi do salão, e a página do pedido consulta a cada 2s.
     * Rotas sensíveis (login, PIN, compra, saque) têm limites próprios.
     */
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 3_000 }],
    }),
    DbModule,
    CommonModule,
    RealtimeModule,
    AuthModule,
    EventsModule,
    PaymentsModule,
    OrdersModule,
    NumbersModule,
    PadrinhoModule,
    AdminModule,
    StateModule,
    PayoutsModule,
    ChallengesModule,
  ],
  controllers: [AppController, HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
