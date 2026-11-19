import {
  Controller,
  Inject,
  Logger,
  MessageEvent,
  Query,
  ServiceUnavailableException,
  Sse,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable } from 'rxjs';
import { EventResolver } from '../common/event-resolver.service';
import { maxSseConnections } from '../config/env';
import {
  EVENT_BUS,
  REALTIME_EVENT_NAMES,
  type EventBus,
  type RealtimeEventName,
  type RealtimePayloadByEvent,
} from './bus';

const HEARTBEAT_MS = 15_000;

@Controller()
@SkipThrottle()
export class EventsController {
  private readonly logger = new Logger('SSE');
  private openConnections = 0;

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
  ) {}

  get connectionCount(): number {
    return this.openConnections;
  }

  /**
   * Stream de eventos de UM casamento. O casamento é resolvido antes de abrir
   * o stream: slug inexistente responde 404 em vez de receber eventos de
   * todos os casais, como acontecia antes.
   */
  @Sse('events')
  async stream(
    @Query('slug') slug?: string,
    @Query('eventId') eventIdQuery?: string,
  ): Promise<Observable<MessageEvent>> {
    if (this.openConnections >= maxSseConnections()) {
      throw new ServiceUnavailableException(
        'Muitas conexões abertas. Tente de novo.',
      );
    }

    const eventId = await this.resolver.resolveId(
      EventResolver.pick(slug, eventIdQuery),
    );

    return new Observable<MessageEvent>((subscriber) => {
      this.openConnections += 1;
      subscriber.next({ data: { type: 'connected', eventId } });

      const unsubs = REALTIME_EVENT_NAMES.map((name: RealtimeEventName) =>
        this.bus.on(name, (payload: RealtimePayloadByEvent[typeof name]) => {
          if (payload.eventId !== eventId) return;
          subscriber.next({ data: { type: name, ...payload } });
        }),
      );

      const heartbeat = setInterval(() => {
        subscriber.next({ data: { type: 'heartbeat' } });
      }, HEARTBEAT_MS);
      heartbeat.unref?.();

      return () => {
        this.openConnections -= 1;
        for (const off of unsubs) off();
        clearInterval(heartbeat);
      };
    });
  }

  logStats(): void {
    this.logger.log(`conexões SSE abertas: ${this.openConnections}`);
  }
}
