import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { EventResolver } from '../common/event-resolver.service';
import { sendSerialized } from '../common/serialized';
import { NumbersService } from './numbers.service';

@Controller('numbers')
export class NumbersController {
  constructor(private readonly numbers: NumbersService) {}

  @Get('board')
  async board(
    @Req() req: Request,
    @Res() res: Response,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ): Promise<void> {
    const payload = await this.numbers.boardSerialized(
      EventResolver.pick(slug, eventId),
    );
    sendSerialized(req, res, payload);
  }

  @Get('check')
  check(
    @Query('ids') ids: string | undefined,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ) {
    return this.numbers.check(ids, EventResolver.pick(slug, eventId));
  }
}
