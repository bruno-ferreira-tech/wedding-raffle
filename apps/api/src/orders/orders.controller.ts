import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { isProduction } from '../config/env';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * Limite por IP generoso de propósito: num casamento muita gente sai pelo
   * mesmo IP do Wi-Fi do salão.
   */
  @Post()
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  create(@Body() body: unknown) {
    return this.orders.create(body);
  }

  @Get(':id')
  getById(
    @Param('id', ParseIntPipe) id: number,
    @Query('token') token?: string,
  ) {
    return this.orders.getById(id, token);
  }

  @Post(':id/confirm-fake')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  confirmFake(
    @Param('id', ParseIntPipe) id: number,
    @Query('token') token?: string,
  ) {
    // Nunca em produção, mesmo que alguém suba com PAYMENT_PROVIDER=fake.
    if (isProduction() && process.env.ALLOW_FAKE_PAYMENTS !== 'true') {
      throw new NotFoundException();
    }
    return this.orders.confirmFake(id, token);
  }
}
