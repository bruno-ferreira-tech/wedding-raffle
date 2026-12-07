import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { platformFeePercent } from '../config/env';
import { DB, type Db, type Tx } from '../db/db.module';
import { events, orders, payouts } from '../db/schema';
import {
  EventInputError,
  parsePixKey,
  parsePixKeyType,
} from '../events/event-input';
import {
  computeBalance,
  parsePayoutAmount,
  resolvePayoutDestination,
  type EventBalance,
} from './balance';
import {
  PAYOUT_TRANSFER_PROVIDER,
  type PayoutTransferProvider,
  type SendPixTransferResult,
} from './transfer-provider';

export type { EventBalance } from './balance';

export type BalanceResponse = EventBalance & {
  platformFeePercent: number;
  pixKey: string | null;
  pixKeyType: string | null;
  lastPayoutAt: string | null;
};

type PayoutRow = typeof payouts.$inferSelect;

/** Formato que o painel espera (transferId/processedAt) + campos originais. */
function toPayoutDto(p: PayoutRow) {
  return {
    ...p,
    transferId: p.providerTransferId,
    processedAt: p.completedAt ? p.completedAt.toISOString() : null,
  };
}

@Injectable()
export class PayoutsService {
  private readonly logger = new Logger('Payouts');

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(PAYOUT_TRANSFER_PROVIDER)
    private readonly transferProvider: PayoutTransferProvider,
  ) {}

  async getBalance(userId: number, eventId: number): Promise<BalanceResponse> {
    const [event] = await this.db
      .select({
        id: events.id,
        pixKey: events.pixKey,
        pixKeyType: events.pixKeyType,
      })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const balance = await this.computeEventBalance(this.db, eventId);

    const [last] = await this.db
      .select({ completedAt: payouts.completedAt })
      .from(payouts)
      .where(and(eq(payouts.eventId, eventId), eq(payouts.status, 'completed')))
      .orderBy(desc(payouts.completedAt))
      .limit(1);

    return {
      ...balance,
      platformFeePercent: platformFeePercent(),
      pixKey: event.pixKey,
      pixKeyType: event.pixKeyType,
      lastPayoutAt: last?.completedAt ? last.completedAt.toISOString() : null,
    };
  }

  /**
   * Saque. O cálculo de saldo e o registro do saque acontecem numa transação
   * com a linha do evento travada (FOR UPDATE). Dois cliques seguidos no botão
   * ficam em fila: o segundo já enxerga o primeiro saque e não consegue sacar
   * o mesmo dinheiro de novo.
   */
  async requestPayout(
    userId: number,
    eventId: number,
    dto:
      | { amountCents?: unknown; pixKey?: unknown; pixKeyType?: unknown }
      | undefined,
  ) {
    let requestedAmount: number | undefined;
    let dtoPixKey: string | null;
    try {
      requestedAmount = parsePayoutAmount(dto?.amountCents);
      dtoPixKey = parsePixKey(dto?.pixKey);
      // O tipo enviado é só validado; vale o tipo cadastrado com a chave.
      parsePixKeyType(dto?.pixKeyType);
    } catch (err) {
      if (err instanceof EventInputError || err instanceof Error) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    const { created, title } = await this.db.transaction(async (tx) => {
      const locked = (await tx.execute(
        sql`select id, title, pix_key, pix_key_type from events where id = ${eventId} and user_id = ${userId} for update`,
      )) as unknown as Array<{
        id: number;
        title: string;
        pix_key: string | null;
        pix_key_type: string | null;
      }>;
      const event = locked[0];
      if (!event) {
        throw new NotFoundException('Evento não encontrado.');
      }

      // O dinheiro só sai para a chave cadastrada no casamento. Uma chave
      // diferente enviada no pedido de saque é recusada, para uma sessão
      // roubada não conseguir desviar o saldo.
      let destination: { pixKey: string; pixKeyType: string };
      try {
        destination = resolvePayoutDestination(
          event.pix_key,
          event.pix_key_type,
          dtoPixKey,
        );
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : 'Chave PIX inválida.',
        );
      }
      const { pixKey, pixKeyType } = destination;

      const balance = await this.computeEventBalance(tx, eventId);
      const amountCents = requestedAmount ?? balance.availableBalanceCents;

      if (amountCents <= 0) {
        throw new BadRequestException(
          'Valor de saque deve ser maior que zero.',
        );
      }
      if (amountCents > balance.availableBalanceCents) {
        throw new BadRequestException(
          'Saldo insuficiente para realizar o saque.',
        );
      }

      const [row] = await tx
        .insert(payouts)
        .values({ eventId, amountCents, pixKey, pixKeyType, status: 'pending' })
        .returning();
      return { created: row, title: event.title };
    });

    let transferResult: SendPixTransferResult;
    try {
      transferResult = await this.transferProvider.sendPixTransfer({
        amountCents: created.amountCents,
        pixKey: created.pixKey,
        pixKeyType: created.pixKeyType,
        description: `Saque Corta-Gravata - ${title}`.slice(0, 140),
        payoutId: created.id,
      });
    } catch (err) {
      // Não sabemos se o dinheiro saiu: mantém pendente (reservado) para
      // conferência manual, em vez de liberar o saldo e arriscar pagar duas vezes.
      this.logger.error(
        `saque ${created.id}: erro na transferência: ${String(err)}`,
      );
      transferResult = {
        transferId: '',
        status: 'pending',
        failureReason: 'Transferência em verificação',
      };
    }

    const [updated] = await this.db
      .update(payouts)
      .set({
        providerTransferId: transferResult.transferId || null,
        status: transferResult.status,
        failureReason: transferResult.failureReason || null,
        completedAt: transferResult.status === 'completed' ? new Date() : null,
      })
      .where(and(eq(payouts.id, created.id), eq(payouts.status, 'pending')))
      .returning();

    const payout = toPayoutDto(updated ?? created);
    return {
      ...payout,
      payout,
      newBalance: await this.getBalance(userId, eventId),
    };
  }

  async listPayouts(userId: number, eventId: number) {
    const [event] = await this.db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const rows = await this.db
      .select()
      .from(payouts)
      .where(eq(payouts.eventId, eventId))
      .orderBy(desc(payouts.createdAt))
      .limit(200);
    return rows.map(toPayoutDto);
  }

  /** Soma tudo no banco (2 consultas), em vez de trazer pedido por pedido. */
  private async computeEventBalance(
    db: Db | Tx,
    eventId: number,
  ): Promise<EventBalance> {
    const [revenue] = await db
      .select({
        gross: sql<string>`coalesce(sum(${orders.totalCents}), 0)`,
        fee: sql<string>`coalesce(sum(${orders.feeCents}), 0)`,
      })
      .from(orders)
      .where(and(eq(orders.eventId, eventId), eq(orders.status, 'paid')));

    const [withdrawn] = await db
      .select({
        completed: sql<string>`coalesce(sum(${payouts.amountCents}) filter (where ${payouts.status} = 'completed'), 0)`,
        pending: sql<string>`coalesce(sum(${payouts.amountCents}) filter (where ${payouts.status} = 'pending'), 0)`,
      })
      .from(payouts)
      .where(eq(payouts.eventId, eventId));

    return computeBalance({
      grossRevenueCents: Number(revenue.gross),
      platformFeeCents: Number(revenue.fee),
      completedPayoutsCents: Number(withdrawn.completed),
      pendingPayoutsCents: Number(withdrawn.pending),
    });
  }
}
