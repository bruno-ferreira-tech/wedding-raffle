import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  CoupleGuard,
  type AuthenticatedCoupleRequest,
} from '../auth/couple.guard';
import { EventsService } from '../events/events.service';
import { ChallengesService } from './challenges.service';

@Controller()
export class ChallengesController {
  constructor(
    private readonly challenges: ChallengesService,
    private readonly eventsService: EventsService,
  ) {}

  // Convidado ------------------------------------------------------------------

  @Get('events/by-slug/:slug/challenges')
  list(@Param('slug') slug: string) {
    return this.challenges.listPublic(slug);
  }

  @Post('events/by-slug/:slug/challenges/photos')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  submit(@Param('slug') slug: string, @Body() body: unknown) {
    return this.challenges.submitPhoto(slug, body);
  }

  @Get('challenges/photos/:id')
  status(
    @Param('id', ParseIntPipe) id: number,
    @Query('token') token?: string,
  ) {
    return this.challenges.photoStatus(id, token);
  }

  @Get('challenges/photos/:id/image')
  async image(
    @Param('id', ParseIntPipe) id: number,
    @Query('v') viewToken: string | undefined,
    @Res() res: Response,
  ) {
    const { bytes, contentType } = await this.challenges.image(id, viewToken);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(bytes);
  }

  @Get('events/by-slug/:slug/challenges/wall')
  wall(@Param('slug') slug: string) {
    return this.challenges.wall(slug);
  }

  @Get('events/by-slug/:slug/bonus/:code')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  checkBonus(@Param('slug') slug: string, @Param('code') code: string) {
    return this.challenges.checkBonus(slug, code);
  }

  // Padrinho (PIN no corpo, como na venda em mãos) ------------------------------

  @Post('events/by-slug/:slug/padrinho/photos')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async queue(
    @Req() req: Request,
    @Param('slug') slug: string,
    @Body('pin') pin: unknown,
  ) {
    const verified = await this.eventsService.verifyPadrinhoPin(
      slug,
      pin,
      req.ip,
    );
    return this.challenges.queue(verified.eventId);
  }

  @Post('events/by-slug/:slug/padrinho/photos/:id/decision')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async decide(
    @Req() req: Request,
    @Param('slug') slug: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { pin?: unknown; approve?: unknown },
  ) {
    const verified = await this.eventsService.verifyPadrinhoPin(
      slug,
      body?.pin,
      req.ip,
    );
    return this.challenges.decide(verified.eventId, id, body?.approve);
  }

  @Post('events/by-slug/:slug/padrinho/photos/:id/remove')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async remove(
    @Req() req: Request,
    @Param('slug') slug: string,
    @Param('id', ParseIntPipe) id: number,
    @Body('pin') pin: unknown,
  ) {
    const verified = await this.eventsService.verifyPadrinhoPin(
      slug,
      pin,
      req.ip,
    );
    return this.challenges.remove(verified.eventId, id);
  }

  // Painel dos noivos --------------------------------------------------------------

  @Get('dashboard/events/:id/challenges')
  @UseGuards(CoupleGuard)
  async dashboard(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    return this.challenges.dashboard(id);
  }

  @Get('dashboard/events/:id/couple-photo')
  @UseGuards(CoupleGuard)
  async couplePhoto(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    const { bytes, contentType } = await this.challenges.couplePhotoImage(id);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(bytes);
  }

  @Put('dashboard/events/:id/couple-photo')
  @UseGuards(CoupleGuard)
  async setCouplePhoto(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    return this.challenges.setCouplePhoto(id, body);
  }

  @Delete('dashboard/events/:id/couple-photo')
  @UseGuards(CoupleGuard)
  async removeCouplePhoto(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    return this.challenges.removeCouplePhoto(id);
  }

  @Put('dashboard/events/:id/challenges')
  @UseGuards(CoupleGuard)
  async save(
    @Req() req: AuthenticatedCoupleRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    await this.eventsService.assertOwner(req.user.userId, id);
    return this.challenges.saveDashboard(id, body);
  }
}
