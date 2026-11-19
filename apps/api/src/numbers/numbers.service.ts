import {
  BadRequestException,
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { CoalescingCache } from '../common/coalescing-cache';
import { serialize, type Serialized } from '../common/serialized';
import { EventResolver, type EventRef } from '../common/event-resolver.service';
import { DB, type Db } from '../db/db.module';
import { raffleNumbers } from '../db/schema';
import {
  EVENT_BUS,
  REALTIME_EVENT_NAMES,
  type EventBus,
} from '../realtime/bus';
import { parseCheckIds } from './parse-check-ids';

export type NumberCheckResult = {
  id: number;
  status: string;
};

export type NumberBoardCell = {
  id: number;
  status: 'disponivel' | 'reservado' | 'pago';
};

/** Cartela vale 1s; qualquer venda do casamento invalida na hora. */
const BOARD_TTL_MS = 1_000;

@Injectable()
export class NumbersService implements OnModuleInit, OnModuleDestroy {
  private readonly boardCache = new CoalescingCache<
    Serialized<NumberBoardCell[]>
  >(BOARD_TTL_MS);
  private unsubscribers: Array<() => void> = [];

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
  ) {}

  onModuleInit(): void {
    this.unsubscribers = REALTIME_EVENT_NAMES.map((name) =>
      this.bus.on(name, (payload) =>
        this.boardCache.invalidate(String(payload.eventId)),
      ),
    );
  }

  onModuleDestroy(): void {
    for (const off of this.unsubscribers) off();
  }

  async resolveEventId(slugOrId?: EventRef): Promise<number> {
    return this.resolver.resolveId(slugOrId);
  }

  async board(slugOrId?: EventRef): Promise<NumberBoardCell[]> {
    return (await this.boardSerialized(slugOrId)).value;
  }

  /** Cartela já em JSON + gzip + ETag, pronta para o controller enviar. */
  async boardSerialized(
    slugOrId?: EventRef,
  ): Promise<Serialized<NumberBoardCell[]>> {
    const eventId = await this.resolver.resolveId(slugOrId);
    return this.boardCache.get(String(eventId), async () => {
      const rows = await this.db
        .select({
          id: raffleNumbers.id,
          status: raffleNumbers.status,
        })
        .from(raffleNumbers)
        .where(eq(raffleNumbers.eventId, eventId))
        .orderBy(asc(raffleNumbers.id));
      return serialize(rows);
    });
  }

  async check(
    idsQuery: string | undefined,
    slugOrId?: EventRef,
  ): Promise<NumberCheckResult[]> {
    let ids: number[];
    try {
      ids = parseCheckIds(idsQuery);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'ids inválidos',
      );
    }

    const eventId = await this.resolver.resolveId(slugOrId);
    const rows = await this.db
      .select({
        id: raffleNumbers.id,
        status: raffleNumbers.status,
      })
      .from(raffleNumbers)
      .where(
        and(eq(raffleNumbers.eventId, eventId), inArray(raffleNumbers.id, ids)),
      );

    const byId = new Map(rows.map((r) => [r.id, r.status]));

    return ids.map((id) => ({
      id,
      status: byId.get(id) ?? 'missing',
    }));
  }
}
