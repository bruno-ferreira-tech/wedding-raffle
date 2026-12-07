import {
  Inject,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { realtimeDriver } from '../config/env';
import { PG_CLIENT, type PgClient } from '../db/db.module';
import {
  EVENT_BUS,
  REALTIME_EVENT_NAMES,
  type EventBus,
  type RealtimeEventName,
} from './bus';

const CHANNEL = 'wr_realtime';

type Envelope = {
  event: RealtimeEventName;
  payload: unknown;
  origin: string;
};

/**
 * Leva os eventos de tempo real entre instâncias da API usando o próprio
 * Postgres (LISTEN/NOTIFY), sem precisar de Redis.
 *
 * Ativado com REALTIME_DRIVER=postgres. Com uma instância só (o caso de
 * ~100 usuários) o driver em memória basta e é o padrão.
 */
@Injectable()
export class PgRealtimeBridge implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('Realtime');
  private readonly origin = randomUUID();
  private unlisten: (() => Promise<void>) | null = null;

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(PG_CLIENT) private readonly sql: PgClient,
  ) {}

  async onModuleInit(): Promise<void> {
    if (realtimeDriver() !== 'postgres') return;

    const listener = await this.sql.listen(CHANNEL, (raw) => {
      try {
        const envelope = JSON.parse(raw) as Envelope;
        if (!REALTIME_EVENT_NAMES.includes(envelope.event)) return;
        this.bus.dispatchLocal(envelope.event, envelope.payload as never);
      } catch (err) {
        this.logger.warn(`mensagem de tempo real inválida: ${String(err)}`);
      }
    });
    this.unlisten = () => listener.unlisten();

    this.bus.setTransport(async (event, payload) => {
      const envelope: Envelope = { event, payload, origin: this.origin };
      await this.sql.notify(CHANNEL, JSON.stringify(envelope));
    });

    this.logger.log('tempo real via Postgres LISTEN/NOTIFY ativo');
  }

  async onApplicationShutdown(): Promise<void> {
    this.bus.setTransport(null);
    if (this.unlisten) {
      await this.unlisten().catch(() => undefined);
      this.unlisten = null;
    }
  }
}
