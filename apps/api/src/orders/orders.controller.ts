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
import { EventResolver } from '../common/event-resolver.service';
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

  /**
   * Consulta direta pelo token público (URL sem ID sequencial).
   * Fica antes de `:id` para o NestJS casar a rota literal primeiro.
   */
  @Get('by-token/:token')
  getByToken(
    @Param('token') token: string,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ) {
    return this.orders.getByToken(token, EventResolver.pick(slug, eventId));
  }

  @Post('by-token/:token/confirm-fake')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  confirmFakeByToken(
    @Param('token') token: string,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ) {
    if (isProduction() && process.env.ALLOW_FAKE_PAYMENTS !== 'true') {
      throw new NotFoundException();
    }
    return this.orders.confirmFakeByToken(
      token,
      EventResolver.pick(slug, eventId),
    );
  }

  /**
   * `slug` (ou `eventId`) é opcional por compatibilidade, mas a página do
   * pedido dentro da festa deve sempre enviar: com ele, pedido de outro
   * casamento responde 404.
   */
  @Get(':id')
  getById(
    @Param('id', ParseIntPipe) id: number,
    @Query('token') token?: string,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ) {
    return this.orders.getById(id, token, EventResolver.pick(slug, eventId));
  }

  @Post(':id/confirm-fake')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  confirmFake(
    @Param('id', ParseIntPipe) id: number,
    @Query('token') token?: string,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ) {
    // Nunca em produção, mesmo que alguém suba com PAYMENT_PROVIDER=fake.
    if (isProduction() && process.env.ALLOW_FAKE_PAYMENTS !== 'true') {
      throw new NotFoundException();
    }
    return this.orders.confirmFake(
      id,
      token,
      EventResolver.pick(slug, eventId),
    );
  }
}
