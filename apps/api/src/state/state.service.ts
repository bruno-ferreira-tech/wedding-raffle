import {
  Inject,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { and, asc, count, desc, eq, sql, sum } from 'drizzle-orm';
import { CoalescingCache } from '../common/coalescing-cache';
import { serialize, type Serialized } from '../common/serialized';
import { EventResolver, type EventRef } from '../common/event-resolver.service';
import { DB, type Db } from '../db/db.module';
import {
  bonusCredits,
  drawResults,
  events,
  orders,
  raffleNumbers,
} from '../db/schema';
import {
  EVENT_BUS,
  REALTIME_EVENT_NAMES,
  type EventBus,
} from '../realtime/bus';

export type StateSnapshot = {
  salesStatus: 'open' | 'closed';
  counts: {
    disponivel: number;
    reservado: number;
    pago: number;
  };
  arrecadadoCents: number;
  recentSales: Array<{
    numberId: number;
    buyerName: string;
    updatedAt: string;
    /** Pedido do pedaço: o telão junta os pedaços de um pedido numa linha só. */
    orderId: number | null;
    /** O que foi pago no pedido inteiro (com bônus, 1 pedaço sai de graça). */
    paidCents: number | null;
    /** O pedido usou um pedaço bônus de desafio. */
    bonus: boolean;
    /** Quantos pedaços do pedido saíram de graça por bônus de desafio. */
    bonusCount: number;
  }>;
  /**
   * O maior pedido pago da noite (PIX ou dinheiro com os padrinhos). Em
   * empate fica quem pagou primeiro: para tomar o lugar é preciso passar.
   */
  maiorCorte: {
    orderId: number;
    buyerName: string;
    totalCents: number;
    pedacos: number;
  } | null;
  drawResults: Array<{
    prizeIndex: number;
    prizeLabel: string;
    numberId: number;
    buyerName: string;
    drawnAt: string;
  }>;
};

/** Placar vale 1s; qualquer venda do casamento invalida na hora. */
const STATE_TTL_MS = 1_000;

@Injectable()
export class StateService implements OnModuleInit, OnModuleDestroy {
  private readonly cache = new CoalescingCache<Serialized<StateSnapshot>>(
    STATE_TTL_MS,
  );
  private unsubscribers: Array<() => void> = [];

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
  ) {}

  onModuleInit(): void {
    this.unsubscribers = REALTIME_EVENT_NAMES.map((name) =>
      this.bus.on(name, (payload) =>
        this.cache.invalidate(String(payload.eventId)),
      ),
    );
  }

  onModuleDestroy(): void {
    for (const off of this.unsubscribers) off();
  }

  async getSnapshot(ref?: EventRef): Promise<StateSnapshot> {
    return (await this.getSnapshotSerialized(ref)).value;
  }

  /** Placar já em JSON + gzip + ETag, pronto para o controller enviar. */
  async getSnapshotSerialized(
    ref?: EventRef,
  ): Promise<Serialized<StateSnapshot>> {
    const eventId = await this.resolver.resolveId(ref);
    return this.cache.get(String(eventId), async () =>
      serialize(await this.load(eventId)),
    );
  }

  private async load(eventId: number): Promise<StateSnapshot> {
    const [event] = await this.db
      .select({ salesStatus: events.salesStatus })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    if (!event) {
      throw new NotFoundException('Casamento não encontrado.');
    }

    const [statusCounts, [revenue], recentRows, winners, [maior]] =
      await Promise.all([
        this.db
          .select({ status: raffleNumbers.status, total: count() })
          .from(raffleNumbers)
          .where(eq(raffleNumbers.eventId, eventId))
          .groupBy(raffleNumbers.status),
        // Soma o que foi efetivamente pago, não "pagos × preço atual": se o
        // casal mudar o preço no meio da festa, o total não fica errado.
        this.db
          .select({ total: sum(orders.totalCents) })
          .from(orders)
          .where(and(eq(orders.eventId, eventId), eq(orders.status, 'paid'))),
        this.db
          .select({
            numberId: raffleNumbers.id,
            buyerName: raffleNumbers.buyerName,
            updatedAt: raffleNumbers.updatedAt,
            orderId: raffleNumbers.orderId,
            paidCents: orders.totalCents,
            // Um pedido pode levar vários bônus: conta os créditos ligados a ele
            bonusCount: sql<number>`(select count(*)::int from ${bonusCredits} where ${bonusCredits.orderId} = ${orders.id} and ${bonusCredits.status} in ('reservado', 'usado'))`,
          })
          .from(raffleNumbers)
          .leftJoin(orders, eq(orders.id, raffleNumbers.orderId))
          .where(
            and(
              eq(raffleNumbers.eventId, eventId),
              eq(raffleNumbers.status, 'pago'),
            ),
          )
          .orderBy(desc(raffleNumbers.updatedAt))
          .limit(30),
        this.db
          .select()
          .from(drawResults)
          .where(eq(drawResults.eventId, eventId))
          .orderBy(asc(drawResults.prizeIndex)),
        this.db
          .select({
            orderId: orders.id,
            buyerName: orders.buyerName,
            totalCents: orders.totalCents,
            numberIds: orders.numberIds,
          })
          .from(orders)
          .where(and(eq(orders.eventId, eventId), eq(orders.status, 'paid')))
          .orderBy(desc(orders.totalCents), asc(orders.paidAt), asc(orders.id))
          .limit(1),
      ]);

    const counts = { disponivel: 0, reservado: 0, pago: 0 };
    for (const row of statusCounts) {
      counts[row.status] = Number(row.total);
    }

    return {
      salesStatus: event.salesStatus,
      counts,
      arrecadadoCents: Number(revenue?.total ?? 0),
      recentSales: recentRows.flatMap((r) =>
        r.buyerName == null
          ? []
          : [
              {
                numberId: r.numberId,
                buyerName: r.buyerName,
                updatedAt: r.updatedAt.toISOString(),
                orderId: r.orderId ?? null,
                paidCents: r.paidCents ?? null,
                bonus: Number(r.bonusCount ?? 0) > 0,
                bonusCount: Number(r.bonusCount ?? 0),
              },
            ],
      ),
      maiorCorte:
        maior && maior.totalCents > 0
          ? {
              orderId: maior.orderId,
              buyerName: maior.buyerName,
              totalCents: maior.totalCents,
              pedacos: maior.numberIds.length,
            }
          : null,
      drawResults: winners.map((w) => ({
        prizeIndex: w.prizeIndex,
        prizeLabel: w.prizeLabel,
        numberId: w.numberId,
        buyerName: w.buyerName,
        drawnAt: w.drawnAt.toISOString(),
      })),
    };
  }
}
