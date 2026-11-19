import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { EventResolver } from '../common/event-resolver.service';
import { DrawService } from '../draw/draw.service';
import { EventsService } from '../events/events.service';

/**
 * Console administrativo legado (/admin). Antes ele mexia em uma tabela
 * global e cancelava pedidos pendentes de TODOS os casamentos. Agora atua
 * só no casamento informado (slug/eventId no corpo) ou no DEFAULT_EVENT_ID.
 */
@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly events: EventsService,
    private readonly draw: DrawService,
    private readonly resolver: EventResolver,
  ) {}

  @Post('sales')
  async setSalesStatus(@Body() body: Record<string, unknown> | undefined) {
    const eventId = await this.resolver.resolveId(
      EventResolver.pick(body?.slug, body?.eventId),
    );
    return this.events.setSalesStatusForEvent(eventId, body?.status);
  }

  @Post('draw')
  drawNext(@Body() body: unknown) {
    return this.draw.drawNext(body);
  }
}
