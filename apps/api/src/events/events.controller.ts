import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  CoupleGuard,
  type AuthenticatedCoupleRequest,
} from '../auth/couple.guard';
import { DrawService } from '../draw/draw.service';
import { OrdersService } from '../orders/orders.service';
import {
  EventsService,
  type CreateEventDto,
  type UpdateEventDto,
} from './events.service';

@Controller()
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly ordersService: OrdersService,
    private readonly drawService: DrawService,
  ) {}

  @Get('events/by-slug/:slug')
  async getPublicEvent(@Param('slug') slug: string) {
    return this.eventsService.getPublicBySlug(slug);
  }

  @Post('events/by-slug/:slug/verify-padrinho')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async verifyPadrinho(
    @Req() req: Request,
    @Param('slug') slug: string,
    @Body('pin') pin: unknown,
  ) {
    return this.eventsService.verifyPadrinhoPin(slug, pin, req.ip);
  }

  @Post('events/by-slug/:slug/padrinho/mark-paid')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async padrinhoMarkPaid(
    @Req() req: Request,
    @Param('slug') slug: string,
    @Body()
    body: {
      pin?: unknown;
      buyerName?: unknown;
      numberIds?: unknown;
      quantity?: unknown;
      bonusCode?: unknown;
      bonusCodes?: unknown;
    },
  ) {
    const verified = await this.eventsService.verifyPadrinhoPin(
      slug,
      body?.pin,
      req.ip,
    );
    return this.ordersService.markPaidForEvent(verified.eventId, {
      buyerName: body?.buyerName,
      numberIds: body?.numberIds,
      quantity: body?.quantity,
      bonusCode: body?.bonusCode,
      bonusCodes: body?.bonusCodes,
    });
  }

  @Get('dashboard/events')
  @UseGuards(CoupleGuard)
  async listUserEvents(@Req() req: AuthenticatedCoupleRequest) {
    return this.eventsService.listByUser(req.user.userId);
  }

  @Post('dashboard/events')
  @UseGuards(CoupleGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async createEvent(
    @Req() req: AuthenticatedCoupleRequest,
    @Body() dto: CreateEventDto,
  ) {
    return this.eventsService.create(req.user.userId, dto);
  }

  @Get('dashboard/events/:id')
  @UseGuards(CoupleGuard)
  async getDashboardEvent(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.eventsService.getDashboardEvent(req.user.userId, id);
  }

  @Put('dashboard/events/:id')
  @UseGuards(CoupleGuard)
  async updateEvent(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEventDto,
  ) {
    return this.eventsService.update(req.user.userId, id, dto);
  }

  @Post('dashboard/events/:id/sales-status')
  @UseGuards(CoupleGuard)
  async setSalesStatus(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body('status') status: unknown,
  ) {
    return this.eventsService.setSalesStatus(req.user.userId, id, status);
  }

  @Post('dashboard/events/:id/draw')
  @UseGuards(CoupleGuard)
  async drawEvent(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body('prizeLabel') prizeLabel?: unknown,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    return this.drawService.drawForEvent(id, prizeLabel);
  }
}
