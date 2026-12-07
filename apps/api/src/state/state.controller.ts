import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { EventResolver } from '../common/event-resolver.service';
import { sendSerialized } from '../common/serialized';
import { StateService } from './state.service';

@Controller('state')
export class StateController {
  constructor(private readonly state: StateService) {}

  @Get()
  async getSnapshot(
    @Req() req: Request,
    @Res() res: Response,
    @Query('slug') slug?: string,
    @Query('eventId') eventId?: string,
  ): Promise<void> {
    const payload = await this.state.getSnapshotSerialized(
      EventResolver.pick(slug, eventId),
    );
    sendSerialized(req, res, payload);
  }
}
