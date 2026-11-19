import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import { EventResolver } from '../common/event-resolver.service';
import { DB, type Db } from '../db/db.module';
import { drawResults, eventPrizes, raffleNumbers } from '../db/schema';
import { eligiblePool, pickWinner } from '../domain/draw';
import { EVENT_BUS, type EventBus } from '../realtime/bus';
import { parseDrawInput } from './draw-validation';

export type DrawWinnerResponse = {
  prizeIndex: number;
  prizeLabel: string;
  numberId: number;
  buyerName: string;
  drawnAt: string;
};

@Injectable()
export class DrawService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
  ) {}

  /** Compatibilidade com /admin/draw: aceita slug ou eventId no corpo. */
  async drawNext(rawBody: unknown): Promise<DrawWinnerResponse> {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    const eventId = await this.resolver.resolveId(
      EventResolver.pick(body.slug, body.eventId),
    );
    return this.drawForEvent(eventId, body.prizeLabel);
  }

  /**
   * Sorteia o próximo prêmio. Roda inteiro numa transação com a linha do
   * evento travada (FOR UPDATE): dois cliques simultâneos no botão viram dois
   * sorteios em sequência, com números diferentes, nunca o mesmo prêmio duas
   * vezes. Os índices únicos em draw_results são a segunda barreira.
   */
  async drawForEvent(
    eventId: number,
    rawPrizeLabel?: unknown,
  ): Promise<DrawWinnerResponse> {
    let input;
    try {
      input = parseDrawInput({ prizeLabel: rawPrizeLabel });
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Sorteio inválido',
      );
    }

    const inserted = await this.db.transaction(async (tx) => {
      const locked = (await tx.execute(
        sql`select sales_status from events where id = ${eventId} for update`,
      )) as unknown as Array<{ sales_status: string }>;
      if (locked.length === 0) {
        throw new NotFoundException('Casamento não encontrado.');
      }
      if (locked[0].sales_status !== 'closed') {
        throw new ConflictException('Sorteio só após fechar vendas');
      }

      const paidRows = await tx
        .select({ id: raffleNumbers.id, buyerName: raffleNumbers.buyerName })
        .from(raffleNumbers)
        .where(
          and(
            eq(raffleNumbers.eventId, eventId),
            eq(raffleNumbers.status, 'pago'),
          ),
        );

      const paid = paidRows
        .filter(
          (r): r is { id: number; buyerName: string } => r.buyerName != null,
        )
        .map((r) => ({ id: r.id, buyerName: r.buyerName }));

      const existing = await tx
        .select({
          numberId: drawResults.numberId,
          prizeIndex: drawResults.prizeIndex,
        })
        .from(drawResults)
        .where(eq(drawResults.eventId, eventId));

      const pool = eligiblePool(
        paid,
        existing.map((d) => d.numberId),
      );

      let winner;
      try {
        winner = pickWinner(pool, (maxExclusive) => randomInt(0, maxExclusive));
      } catch (err) {
        throw new ConflictException(
          err instanceof Error ? err.message : 'Nenhum número elegível',
        );
      }

      const prizeIndex =
        existing.reduce((max, d) => Math.max(max, d.prizeIndex), 0) + 1;

      let prizeLabel = input.prizeLabel;
      if (!prizeLabel) {
        const [configured] = await tx
          .select({ label: eventPrizes.label })
          .from(eventPrizes)
          .where(
            and(
              eq(eventPrizes.eventId, eventId),
              eq(eventPrizes.prizeIndex, prizeIndex),
            ),
          )
          .orderBy(asc(eventPrizes.id))
          .limit(1);
        prizeLabel = configured?.label ?? `Prêmio ${prizeIndex}`;
      }

      const [row] = await tx
        .insert(drawResults)
        .values({
          eventId,
          prizeIndex,
          prizeLabel: prizeLabel.slice(0, 120),
          numberId: winner.id,
          buyerName: winner.buyerName,
        })
        .returning();
      return row;
    });

    this.bus.emit('draw.winner', {
      eventId,
      prizeIndex: inserted.prizeIndex,
      prizeLabel: inserted.prizeLabel,
      numberId: inserted.numberId,
      buyerName: inserted.buyerName,
    });

    return {
      prizeIndex: inserted.prizeIndex,
      prizeLabel: inserted.prizeLabel,
      numberId: inserted.numberId,
      buyerName: inserted.buyerName,
      drawnAt: inserted.drawnAt.toISOString(),
    };
  }
}
