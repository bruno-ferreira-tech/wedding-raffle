import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { and, count, eq, inArray, lt, notInArray, sql } from 'drizzle-orm';
import { normalizeBonusCode } from '../challenges/challenge-rules';
import { ChallengesService } from '../challenges/challenges.service';
import { EventResolver, type EventRef } from '../common/event-resolver.service';
import {
  maxNumbersPerOrder,
  platformFeePercent,
  requireOrderToken,
  reservationMinutes,
} from '../config/env';
import { DB, type Db, type Tx } from '../db/db.module';
import {
  bonusCredits,
  drawResults,
  events,
  orders,
  raffleNumbers,
} from '../db/schema';
import { totalCents } from '../domain/money';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/types';
import { EVENT_BUS, type EventBus } from '../realtime/bus';
import {
  parseCreateOrderInput,
  reservationExpiresAt,
  type CreateOrderInput,
} from './order-validation';

export type OrderResponse = {
  id: number;
  status: string;
  buyerName: string;
  source: string;
  totalCents: number;
  numberIds: number[];
  pixCopyPaste: string | null;
  pixQrBase64: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  /** O pedido levou 1 pedaço bônus de um desafio, sem cobrar. */
  bonus: boolean;
  /** Quantos pedaços saíram de graça por bônus de desafio. */
  bonusCount: number;
  /**
   * Segredo para acompanhar o pedido (GET /orders/:id?token=...). Só aparece
   * na resposta de criação ou para quem já apresentou o token.
   */
  publicToken?: string;
  numbers: Array<{
    id: number;
    status: string;
    buyerName: string | null;
  }>;
};

export function generateOrderToken(): string {
  return randomBytes(24).toString('base64url');
}

function tokensMatch(provided: string, expected: string | null): boolean {
  if (!expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

type OrderRow = typeof orders.$inferSelect;

/**
 * Folga depois do vencimento antes de liberar os números. Cobre o caso do
 * convidado que pagou no último segundo e o webhook ainda está a caminho.
 */
export const EXPIRY_GRACE_MS = 60_000;

/** Erro interno para desfazer a transação de recuperação de pagamento atrasado. */
class LatePaymentNotRecoverable extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger('Orders');

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
    private readonly challenges: ChallengesService,
  ) {}

  // ---------------------------------------------------------------------------
  // Compra pelo convidado (PIX)
  // ---------------------------------------------------------------------------

  async create(rawBody: unknown): Promise<OrderResponse> {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    const eventId = await this.resolver.resolveId(
      EventResolver.pick(body.slug, body.eventId),
    );
    const event = await this.loadSalesInfo(eventId);
    const input = this.parseInput(body, event.totalNumbers);
    const bonusCodes = await this.parseBonusCodes(body, eventId, input.quantity);

    // Cada bônus deixa um pedaço de graça; pelo menos um é sempre pago.
    const paidCount = input.quantity - bonusCodes.length;
    const amount = totalCents(paidCount, event.ticketPriceCents);
    const feeCents = this.computeFee(amount);
    const now = new Date();
    const expiresAt = reservationExpiresAt(now, reservationMinutes());

    const orderRow = await this.db.transaction(async (tx) => {
      await this.assertSalesOpen(tx, eventId);
      const numberIds = await this.resolveNumbers(tx, eventId, input, now);

      const bonusCreditIds = await this.lockBonuses(tx, eventId, bonusCodes);

      const [created] = await tx
        .insert(orders)
        .values({
          eventId,
          buyerName: input.buyerName,
          source: 'convidado',
          status: 'pending',
          totalCents: amount,
          feeCents,
          numberIds,
          expiresAt,
          publicToken: generateOrderToken(),
          bonusCreditId: bonusCreditIds[0] ?? null,
        })
        .returning();

      await this.claimNumbers(
        tx,
        eventId,
        input.buyerName,
        numberIds,
        created.id,
        'reservado',
        now,
      );

      if (bonusCreditIds.length > 0) {
        await tx
          .update(bonusCredits)
          .set({ status: 'reservado', orderId: created.id })
          .where(inArray(bonusCredits.id, bonusCreditIds));
      }
      return created;
    });

    let pix;
    try {
      pix = await this.payments.createPixCharge({
        orderId: orderRow.id,
        amountCents: amount,
        buyerName: input.buyerName,
        expiresAt,
      });
    } catch (err) {
      // O detalhe do provedor vai para o log, não para o convidado.
      this.logger.error(
        `falha ao criar cobrança PIX do pedido ${orderRow.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
      await this.rollbackReservation(orderRow.id, eventId);
      throw new ServiceUnavailableException(
        'Não foi possível gerar o PIX agora. Seus números foram liberados; tente de novo.',
      );
    }

    const [updated] = await this.db
      .update(orders)
      .set({
        provider: pix.provider,
        providerChargeId: pix.providerChargeId,
        pixCopyPaste: pix.copyPaste,
        pixQrBase64: pix.qrBase64 ?? null,
      })
      .where(eq(orders.id, orderRow.id))
      .returning();

    this.bus.emit('order.reserved', {
      orderId: updated.id,
      numberIds: updated.numberIds,
      eventId,
    });

    return this.toResponse(updated, { includeToken: true });
  }

  // ---------------------------------------------------------------------------
  // Venda assistida pelo padrinho (dinheiro em mãos)
  // ---------------------------------------------------------------------------

  async markPaid(rawBody: unknown): Promise<OrderResponse> {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    const eventId = await this.resolver.resolveId(
      EventResolver.pick(body.slug, body.eventId),
    );
    return this.markPaidForEvent(eventId, body);
  }

  async markPaidForEvent(
    eventId: number,
    rawBody: unknown,
  ): Promise<OrderResponse> {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    const event = await this.loadSalesInfo(eventId);
    const input = this.parseInput(body, event.totalNumbers);
    // O convidado que cumpriu um desafio também pode usar o bônus pagando em
    // dinheiro: mesma regra do PIX (2 pedaços ou mais, 1 sai de graça)
    const bonusCodes = await this.parseBonusCodes(body, eventId, input.quantity);

    const paidCount = input.quantity - bonusCodes.length;
    const amount = totalCents(paidCount, event.ticketPriceCents);
    const feeCents = this.computeFee(amount);
    const paidAt = new Date();

    const orderRow = await this.db.transaction(async (tx) => {
      await this.assertSalesOpen(tx, eventId);
      const numberIds = await this.resolveNumbers(tx, eventId, input, paidAt);

      // Confere de novo com as linhas dos bônus travadas: dois usos ao mesmo tempo não passam
      const bonusCreditIds = await this.lockBonuses(tx, eventId, bonusCodes);

      const [created] = await tx
        .insert(orders)
        .values({
          eventId,
          buyerName: input.buyerName,
          source: 'padrinho',
          status: 'paid',
          totalCents: amount,
          feeCents,
          numberIds,
          paidAt,
          publicToken: generateOrderToken(),
          bonusCreditId: bonusCreditIds[0] ?? null,
        })
        .returning();

      await this.claimNumbers(
        tx,
        eventId,
        input.buyerName,
        numberIds,
        created.id,
        'pago',
        paidAt,
      );
      // Pago na hora: os bônus já saem como usados
      if (bonusCreditIds.length > 0) {
        await tx
          .update(bonusCredits)
          .set({ status: 'usado', orderId: created.id, usedAt: paidAt })
          .where(inArray(bonusCredits.id, bonusCreditIds));
      }
      return created;
    });

    this.bus.emit('sale.completed', {
      orderId: orderRow.id,
      numberIds: orderRow.numberIds,
      eventId,
    });

    return this.toResponse(orderRow, { includeToken: true });
  }

  // ---------------------------------------------------------------------------
  // Consulta
  // ---------------------------------------------------------------------------

  async getById(
    id: number,
    token?: string,
    event?: EventRef,
  ): Promise<OrderResponse> {
    if (!Number.isInteger(id) || id < 1) {
      throw new BadRequestException('Pedido inválido');
    }

    const order = await this.findAuthorizedOrder(id, token, event);

    if (this.isPastGrace(order)) {
      const settled = await this.settleExpiredOrder(order);
      return this.toResponse(settled, { includeToken: !!token });
    }

    return this.toResponse(order, { includeToken: !!token });
  }

  async getByToken(
    token: string,
    event?: EventRef,
  ): Promise<OrderResponse> {
    const order = await this.findAuthorizedOrderByToken(token, event);

    if (this.isPastGrace(order)) {
      const settled = await this.settleExpiredOrder(order);
      return this.toResponse(settled, { includeToken: true });
    }

    return this.toResponse(order, { includeToken: true });
  }

  /**
   * Busca o pedido direto pelo token público (URL sem ID sequencial).
   * - token inválido ou inexistente: 404;
   * - casamento informado (slug ou id): o pedido tem que ser dele, senão 404.
   */
  private async findAuthorizedOrderByToken(
    token: string,
    event?: EventRef,
  ): Promise<OrderRow> {
    if (!token || token.length > 128) {
      throw new NotFoundException('Pedido não encontrado');
    }
    const [order] = await this.db
      .select()
      .from(orders)
      .where(eq(orders.publicToken, token))
      .limit(1);
    if (!order || !tokensMatch(token, order.publicToken)) {
      throw new NotFoundException('Pedido não encontrado');
    }
    if (event !== undefined && event !== null && event !== '') {
      const eventId = await this.resolver.resolveId(event);
      if (order.eventId !== eventId) {
        throw new NotFoundException('Pedido não encontrado');
      }
    }
    return order;
  }

  /**
   * Busca o pedido conferindo o token público.
   * - token informado: precisa bater, senão 404 (não revela que o id existe);
   * - sem token: só aceito enquanto REQUIRE_ORDER_TOKEN estiver desligado,
   *   para o front atual continuar funcionando durante a migração;
   * - casamento informado (slug ou id): o pedido tem que ser dele, senão 404.
   *   Assim /e/ana-e-beto/pedido/123 nunca mostra um pedido de outra festa.
   */
  private async findAuthorizedOrder(
    id: number,
    token?: string,
    event?: EventRef,
  ): Promise<OrderRow> {
    const order = await this.findOrder(id);
    if (!order) {
      throw new NotFoundException('Pedido não encontrado');
    }
    if (event !== undefined && event !== null && event !== '') {
      const eventId = await this.resolver.resolveId(event);
      if (order.eventId !== eventId) {
        throw new NotFoundException('Pedido não encontrado');
      }
    }
    if (token !== undefined && token !== '') {
      if (token.length > 128 || !tokensMatch(token, order.publicToken)) {
        throw new NotFoundException('Pedido não encontrado');
      }
      return order;
    }
    if (requireOrderToken()) {
      throw new NotFoundException('Pedido não encontrado');
    }
    return order;
  }

  // ---------------------------------------------------------------------------
  // Confirmação de pagamento (webhook, reconciliador, botão fake)
  // ---------------------------------------------------------------------------

  async confirmFakeByToken(
    token: string,
    event?: EventRef,
  ): Promise<OrderResponse> {
    if (process.env.PAYMENT_PROVIDER !== 'fake') {
      throw new NotFoundException();
    }
    const order = await this.findAuthorizedOrderByToken(token, event);
    return this.toResponse(await this.confirmPaidOrder(order), {
      includeToken: true,
    });
  }

  async confirmFake(
    id: number,
    token?: string,
    event?: EventRef,
  ): Promise<OrderResponse> {
    if (process.env.PAYMENT_PROVIDER !== 'fake') {
      throw new NotFoundException();
    }
    const order = await this.findAuthorizedOrder(id, token, event);
    // Simula a chegada do PIX. Em pedido expirado/cancelado isso reproduz o
    // "pagamento atrasado", o mesmo caminho que um webhook real percorreria.
    return this.toResponse(await this.confirmPaidOrder(order), {
      includeToken: !!token,
    });
  }

  /**
   * Chamado pelos webhooks. Idempotente: o mesmo aviso repetido não muda nada.
   * Retorna null quando a cobrança não é nossa.
   */
  async confirmPaidByProviderChargeId(
    providerChargeId: string,
    paidAmountCents?: number,
  ): Promise<OrderResponse | null> {
    const [order] = await this.db
      .select()
      .from(orders)
      .where(eq(orders.providerChargeId, providerChargeId))
      .limit(1);

    if (!order) {
      return null;
    }

    return this.toResponse(await this.confirmPaidOrder(order, paidAmountCents));
  }

  /** @deprecated use confirmFake ou confirmPaidByProviderChargeId. */
  async confirmPaidByOrderId(id: number): Promise<OrderResponse> {
    const order = await this.findOrder(id);
    if (!order) {
      throw new NotFoundException('Pedido não encontrado');
    }
    return this.toResponse(await this.confirmPaidOrder(order));
  }

  /**
   * Transição para pago. Cobre três situações:
   * 1. pedido pendente: reservado → pago (caso normal);
   * 2. pedido já pago: não faz nada (webhook repetido);
   * 3. pedido expirado/cancelado: o dinheiro entrou mesmo assim. Tenta
   *    recuperar os números; se alguém já comprou ou o sorteio começou, marca
   *    refund_required para o casal estornar, em vez de ignorar em silêncio.
   */
  async confirmPaidOrder(
    order: OrderRow,
    paidAmountCents?: number,
  ): Promise<OrderRow> {
    if (order.status === 'paid' || order.status === 'refund_required') {
      return order;
    }

    if (paidAmountCents !== undefined && paidAmountCents !== order.totalCents) {
      this.logger.error(
        `pedido ${order.id}: valor pago ${paidAmountCents} difere do esperado ${order.totalCents}`,
      );
      return this.markRefundRequired(order.id, 'amount_mismatch');
    }

    if (order.status === 'pending') {
      const paid = await this.confirmPending(order);
      if (paid) return paid;
      // Alguém mudou o status no meio do caminho; relê e decide de novo.
      const fresh = await this.findOrder(order.id);
      if (!fresh || fresh.status === 'pending') return fresh ?? order;
      return this.confirmPaidOrder(fresh, paidAmountCents);
    }

    return this.recoverLatePayment(order);
  }

  // ---------------------------------------------------------------------------
  // Manutenção (chamado pelo OrdersMaintenance)
  // ---------------------------------------------------------------------------

  /** Pedidos pendentes cuja reserva venceu (com folga). */
  async findExpiredCandidates(
    limit: number,
    now = new Date(),
  ): Promise<OrderRow[]> {
    return this.db
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.status, 'pending'),
          lt(orders.expiresAt, new Date(now.getTime() - EXPIRY_GRACE_MS)),
        ),
      )
      .orderBy(orders.expiresAt)
      .limit(limit);
  }

  /** Pedidos pendentes ainda no prazo, para conferir no provedor. */
  async findPendingForReconcile(
    olderThanMs: number,
    limit: number,
    excludeIds: number[],
    now = new Date(),
  ): Promise<OrderRow[]> {
    const conditions = [
      eq(orders.status, 'pending'),
      lt(orders.createdAt, new Date(now.getTime() - olderThanMs)),
      sql`${orders.providerChargeId} is not null`,
    ];
    if (excludeIds.length > 0) {
      conditions.push(notInArray(orders.id, excludeIds));
    }
    return this.db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(orders.createdAt)
      .limit(limit);
  }

  supportsChargeLookup(): boolean {
    return typeof this.payments.getChargeStatus === 'function';
  }

  /**
   * Decide o destino de um pedido vencido: se o provedor diz que foi pago,
   * confirma; senão, expira e libera os números.
   */
  async settleExpiredOrder(order: OrderRow): Promise<OrderRow> {
    if (order.status !== 'pending') return order;

    if (order.providerChargeId && this.payments.getChargeStatus) {
      try {
        const charge = await this.payments.getChargeStatus(
          order.providerChargeId,
        );
        if (charge.status === 'paid') {
          return this.confirmPaidOrder(order, charge.amountCents);
        }
        if (charge.status === 'pending') {
          await this.cancelChargeQuietly(order);
        }
      } catch (err) {
        // Provedor fora do ar: não expira agora para não perder um pagamento.
        this.logger.warn(
          `não consegui consultar a cobrança do pedido ${order.id}; tento no próximo ciclo: ${String(err)}`,
        );
        return order;
      }
    }

    await this.expireOrders([order.id]);
    return (await this.findOrder(order.id)) ?? order;
  }

  /**
   * Tenta fechar o QR Code no provedor antes de devolver os números. Falha
   * aqui não impede a expiração: se o convidado pagar mesmo assim, o
   * pagamento atrasado é tratado por confirmPaidOrder.
   */
  private async cancelChargeQuietly(order: OrderRow): Promise<void> {
    if (!order.providerChargeId || !this.payments.cancelCharge) return;
    try {
      await this.payments.cancelCharge(order.providerChargeId);
    } catch (err) {
      this.logger.warn(
        `não consegui cancelar a cobrança do pedido ${order.id} no provedor: ${String(err)}`,
      );
    }
  }

  /** Confere no provedor um pedido ainda pendente. */
  async reconcilePending(order: OrderRow): Promise<OrderRow> {
    if (
      order.status !== 'pending' ||
      !order.providerChargeId ||
      !this.payments.getChargeStatus
    ) {
      return order;
    }
    const charge = await this.payments.getChargeStatus(order.providerChargeId);
    if (charge.status === 'paid') {
      return this.confirmPaidOrder(order, charge.amountCents);
    }
    return order;
  }

  /**
   * Expira pedidos pendentes e devolve os números para a cartela. Tudo
   * condicionado ao status atual, então rodar duas vezes (ou em duas
   * instâncias) é seguro.
   */
  async expireOrders(orderIds: number[]): Promise<number> {
    if (orderIds.length === 0) return 0;

    const expired = await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(orders)
        .set({ status: 'expired' })
        .where(and(inArray(orders.id, orderIds), eq(orders.status, 'pending')))
        .returning({ id: orders.id, eventId: orders.eventId });

      if (rows.length === 0) return rows;

      await tx
        .update(raffleNumbers)
        .set({
          status: 'disponivel',
          orderId: null,
          buyerName: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            inArray(
              raffleNumbers.orderId,
              rows.map((r) => r.id),
            ),
            eq(raffleNumbers.status, 'reservado'),
          ),
        );
      return rows;
    });

    this.emitReleased(expired);
    return expired.length;
  }

  // ---------------------------------------------------------------------------
  // Internos
  // ---------------------------------------------------------------------------

  /**
   * Códigos de bônus opcionais: `bonusCodes` (lista) e/ou `bonusCode` (um só,
   * como antes). Cada um deixa 1 pedaço de graça e pelo menos 1 pedaço é pago.
   * Confere antes da transação para calcular o valor; a transação confere de
   * novo com as linhas travadas.
   */
  private async parseBonusCodes(
    body: Record<string, unknown>,
    eventId: number,
    quantity: number,
  ): Promise<string[]> {
    const brutos: unknown[] = [];
    if (Array.isArray(body.bonusCodes)) brutos.push(...body.bonusCodes);
    else if (body.bonusCodes !== undefined && body.bonusCodes !== null) {
      throw new BadRequestException('Códigos de bônus inválidos.');
    }
    if (body.bonusCode !== undefined && body.bonusCode !== null) {
      brutos.push(body.bonusCode);
    }
    const codes: string[] = [];
    for (const bruto of brutos) {
      if (bruto === '') continue;
      const code = normalizeBonusCode(bruto);
      if (!code) throw new BadRequestException('Código de bônus inválido.');
      if (!codes.includes(code)) codes.push(code);
    }
    if (codes.length === 0) return [];
    if (quantity < codes.length + 1) {
      throw new BadRequestException(
        codes.length === 1
          ? 'O bônus vale junto com uma compra: escolha pelo menos 2 pedaços.'
          : `Com ${codes.length} bônus, escolha pelo menos ${codes.length + 1} pedaços: 1 precisa ser pago.`,
      );
    }
    for (const code of codes) {
      const check = await this.challenges.findUsableBonus(this.db, eventId, code);
      if (!check.valid) {
        throw new ConflictException(
          `O bônus ${code} não existe ou já foi usado.`,
        );
      }
    }
    return codes;
  }

  /** Trava e confere cada bônus dentro da transação; devolve os ids na mesma ordem. */
  private async lockBonuses(
    tx: Tx,
    eventId: number,
    codes: string[],
  ): Promise<number[]> {
    const ids: number[] = [];
    // Em ordem alfabética: duas compras com os mesmos códigos travam na mesma ordem
    for (const code of [...codes].sort()) {
      const check = await this.challenges.findUsableBonus(tx, eventId, code, true);
      if (!check.valid || !check.creditId) {
        throw new ConflictException(`O bônus ${code} já foi usado.`);
      }
      ids.push(check.creditId);
    }
    return ids;
  }

  /** O pedido foi pago: os bônus reservados nele passam a usados. */
  private async markBonusUsed(
    tx: Tx,
    order: OrderRow,
    at: Date,
  ): Promise<void> {
    await tx
      .update(bonusCredits)
      .set({ status: 'usado', usedAt: at })
      .where(
        and(
          eq(bonusCredits.orderId, order.id),
          eq(bonusCredits.status, 'reservado'),
        ),
      );
  }

  /** Quantos bônus este pedido levou (reservados ou já usados). */
  private async countBonuses(orderId: number): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(bonusCredits)
      .where(
        and(
          eq(bonusCredits.orderId, orderId),
          inArray(bonusCredits.status, ['reservado', 'usado']),
        ),
      );
    return Number(row?.total ?? 0);
  }

  private parseInput(
    body: Record<string, unknown>,
    totalNumbers: number,
  ): CreateOrderInput {
    try {
      return parseCreateOrderInput(
        {
          buyerName: body.buyerName,
          numberIds: body.numberIds,
          quantity: body.quantity,
        },
        { maxNumberId: totalNumbers, maxCount: maxNumbersPerOrder() },
      );
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Pedido inválido',
      );
    }
  }

  private async loadSalesInfo(eventId: number) {
    const [event] = await this.db
      .select({
        id: events.id,
        salesStatus: events.salesStatus,
        totalNumbers: events.totalNumbers,
        ticketPriceCents: events.ticketPriceCents,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Casamento não encontrado.');
    }
    if (event.salesStatus === 'closed') {
      throw new ConflictException('Vendas encerradas');
    }
    return event;
  }

  /**
   * Trava compartilhada na linha do evento. Fechar as vendas faz UPDATE nessa
   * linha, então espera as reservas em andamento terminarem, e nenhuma
   * reserva nova entra depois do fechamento.
   */
  private async assertSalesOpen(tx: Tx, eventId: number): Promise<void> {
    const rows = await tx.execute<{ sales_status: string }>(
      sql`select sales_status from events where id = ${eventId} for share`,
    );
    const status = (rows as unknown as Array<{ sales_status: string }>)[0]
      ?.sales_status;
    if (status !== 'open') {
      throw new ConflictException('Vendas encerradas');
    }
  }

  /**
   * Define os números do pedido dentro da transação. Com números escolhidos
   * (modo antigo), devolve os mesmos depois de liberar reservas vencidas.
   * Só com a quantidade, sorteia números livres no próprio banco.
   */
  private async resolveNumbers(
    tx: Tx,
    eventId: number,
    input: CreateOrderInput,
    now: Date,
  ): Promise<number[]> {
    if (input.numberIds) {
      await this.releaseExpiredHolding(tx, eventId, input.numberIds, now);
      return input.numberIds;
    }

    let picked = await this.pickFreeNumbers(tx, eventId, input.quantity);
    if (picked.length < input.quantity) {
      // Perto do fim pode haver números presos em reservas vencidas que o
      // ciclo de limpeza ainda não devolveu. Libera e tenta mais uma vez.
      await this.releaseExpiredHolding(tx, eventId, undefined, now);
      picked = await this.pickFreeNumbers(tx, eventId, input.quantity);
    }
    if (picked.length < input.quantity) {
      const available = await this.countFreeNumbers(tx, eventId);
      throw new ConflictException({
        statusCode: 409,
        message:
          available === 0
            ? 'Todos os pedaços já foram cortados.'
            : `Restam só ${available} pedaço${available === 1 ? '' : 's'}.`,
        available,
      });
    }
    return picked;
  }

  /**
   * Sorteia números livres e já os trava. `FOR UPDATE SKIP LOCKED` faz cada
   * pedido simultâneo pular as linhas que outro pedido acabou de pegar: 100
   * convidados ao mesmo tempo recebem números diferentes, sem esperar uns
   * pelos outros e sem erro de conflito.
   */
  private async pickFreeNumbers(
    tx: Tx,
    eventId: number,
    quantity: number,
  ): Promise<number[]> {
    const rows = (await tx.execute<{ id: number }>(
      sql`select id from raffle_numbers
        where event_id = ${eventId} and status = 'disponivel'
        order by random()
        limit ${quantity}
        for update skip locked`,
    )) as unknown as Array<{ id: number }>;
    return rows.map((r) => Number(r.id)).sort((a, b) => a - b);
  }

  private async countFreeNumbers(tx: Tx, eventId: number): Promise<number> {
    const rows = (await tx.execute<{ n: number }>(
      sql`select count(*)::int as n from raffle_numbers
        where event_id = ${eventId} and status = 'disponivel'`,
    )) as unknown as Array<{ n: number }>;
    return Number(rows[0]?.n ?? 0);
  }

  /**
   * Reserva atômica: UPDATE condicional em status = 'disponivel'. Se dois
   * convidados disputam o mesmo número, o Postgres serializa as linhas e só
   * um UPDATE afeta a linha; o outro recebe 409 e a transação é desfeita.
   */
  private async claimNumbers(
    tx: Tx,
    eventId: number,
    buyerName: string,
    numberIds: number[],
    orderId: number,
    status: 'reservado' | 'pago',
    at: Date,
  ): Promise<void> {
    const claimed = await tx
      .update(raffleNumbers)
      .set({
        status,
        orderId,
        buyerName,
        updatedAt: at,
      })
      .where(
        and(
          eq(raffleNumbers.eventId, eventId),
          inArray(raffleNumbers.id, numberIds),
          eq(raffleNumbers.status, 'disponivel'),
        ),
      )
      .returning({ id: raffleNumbers.id });

    if (claimed.length !== numberIds.length) {
      const got = new Set(claimed.map((c) => c.id));
      const missing = numberIds.filter((n) => !got.has(n));
      throw new ConflictException({
        statusCode: 409,
        message: `Número(s) indisponível(is): ${missing.join(', ')}`,
        unavailable: missing,
      });
    }
  }

  /**
   * Antes de reservar, devolve à cartela os números que estão presos em
   * pedidos já vencidos (com folga). Assim o convidado não fica bloqueado
   * esperando o ciclo de limpeza. Sem `numberIds`, olha a cartela inteira.
   */
  private async releaseExpiredHolding(
    tx: Tx,
    eventId: number,
    numberIds: number[] | undefined,
    now: Date,
  ): Promise<void> {
    const holders = tx
      .select({ orderId: raffleNumbers.orderId })
      .from(raffleNumbers)
      .where(
        and(
          eq(raffleNumbers.eventId, eventId),
          numberIds ? inArray(raffleNumbers.id, numberIds) : undefined,
          eq(raffleNumbers.status, 'reservado'),
        ),
      );

    const expired = await tx
      .update(orders)
      .set({ status: 'expired' })
      .where(
        and(
          eq(orders.eventId, eventId),
          eq(orders.status, 'pending'),
          lt(orders.expiresAt, new Date(now.getTime() - EXPIRY_GRACE_MS)),
          inArray(orders.id, holders),
        ),
      )
      .returning({ id: orders.id, eventId: orders.eventId });

    if (expired.length === 0) return;

    await tx
      .update(raffleNumbers)
      .set({
        status: 'disponivel',
        orderId: null,
        buyerName: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(raffleNumbers.eventId, eventId),
          inArray(
            raffleNumbers.orderId,
            expired.map((e) => e.id),
          ),
          eq(raffleNumbers.status, 'reservado'),
        ),
      );
  }

  private async confirmPending(order: OrderRow): Promise<OrderRow | null> {
    const paidAt = new Date();

    const claimed = await this.db.transaction(async (tx) => {
      // Reivindica a transição pending → paid primeiro: dois webhooks
      // simultâneos não confirmam duas vezes.
      const [row] = await tx
        .update(orders)
        .set({ status: 'paid', paidAt })
        .where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
        .returning();

      if (!row) return null;

      const confirmed = await tx
        .update(raffleNumbers)
        .set({ status: 'pago', updatedAt: paidAt })
        .where(
          and(
            eq(raffleNumbers.eventId, order.eventId),
            eq(raffleNumbers.orderId, order.id),
            eq(raffleNumbers.status, 'reservado'),
          ),
        )
        .returning({ id: raffleNumbers.id });

      if (confirmed.length !== order.numberIds.length) {
        throw new ConflictException(
          'Números do pedido não estão reservados para confirmação',
        );
      }

      await this.markBonusUsed(tx, row, paidAt);
      return row;
    });

    if (claimed) {
      this.bus.emit('sale.completed', {
        orderId: claimed.id,
        numberIds: claimed.numberIds,
        eventId: claimed.eventId,
      });
    }
    return claimed;
  }

  private async recoverLatePayment(order: OrderRow): Promise<OrderRow> {
    const paidAt = new Date();
    try {
      const recovered = await this.db.transaction(async (tx) => {
        // Trava o evento: nada de sorteio começando no meio da recuperação.
        await tx.execute(
          sql`select id from events where id = ${order.eventId} for update`,
        );

        const [{ total }] = await tx
          .select({ total: count() })
          .from(drawResults)
          .where(eq(drawResults.eventId, order.eventId));
        if (Number(total) > 0) {
          throw new LatePaymentNotRecoverable('late_payment_after_draw');
        }

        const [row] = await tx
          .update(orders)
          .set({
            status: 'paid',
            paidAt,
            statusReason: 'late_payment_recovered',
          })
          .where(
            and(
              eq(orders.id, order.id),
              inArray(orders.status, ['expired', 'cancelled']),
            ),
          )
          .returning();
        if (!row) {
          throw new LatePaymentNotRecoverable('status_changed');
        }

        const claimed = await tx
          .update(raffleNumbers)
          .set({
            status: 'pago',
            orderId: order.id,
            buyerName: order.buyerName,
            updatedAt: paidAt,
          })
          .where(
            and(
              eq(raffleNumbers.eventId, order.eventId),
              inArray(raffleNumbers.id, order.numberIds),
              eq(raffleNumbers.status, 'disponivel'),
            ),
          )
          .returning({ id: raffleNumbers.id });

        if (claimed.length !== order.numberIds.length) {
          throw new LatePaymentNotRecoverable('late_payment_numbers_taken');
        }
        // O dinheiro entrou com o desconto do bônus: o bônus fica usado mesmo
        // que, no intervalo, outro pedido tenha reservado o mesmo código.
        await this.markBonusUsed(tx, row, paidAt);
        return row;
      });

      this.logger.warn(`pedido ${order.id}: pagamento atrasado recuperado`);
      this.bus.emit('sale.completed', {
        orderId: recovered.id,
        numberIds: recovered.numberIds,
        eventId: recovered.eventId,
      });
      return recovered;
    } catch (err) {
      if (!(err instanceof LatePaymentNotRecoverable)) throw err;
      if (err.reason === 'status_changed') {
        return (await this.findOrder(order.id)) ?? order;
      }
      this.logger.error(
        `pedido ${order.id}: pagamento recebido sem números disponíveis (${err.reason}); estorno necessário`,
      );
      return this.markRefundRequired(order.id, err.reason);
    }
  }

  private async markRefundRequired(
    orderId: number,
    reason: string,
  ): Promise<OrderRow> {
    const [row] = await this.db
      .update(orders)
      .set({ status: 'refund_required', statusReason: reason })
      .where(
        and(
          eq(orders.id, orderId),
          inArray(orders.status, ['pending', 'expired', 'cancelled']),
        ),
      )
      .returning();
    if (row) {
      // Se ainda havia números reservados para ele, devolve.
      const released = await this.db
        .update(raffleNumbers)
        .set({
          status: 'disponivel',
          orderId: null,
          buyerName: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(raffleNumbers.orderId, orderId),
            eq(raffleNumbers.status, 'reservado'),
          ),
        )
        .returning({ id: raffleNumbers.id });
      if (released.length > 0) {
        this.emitReleased([{ id: row.id, eventId: row.eventId }]);
      }
      return row;
    }
    return (await this.findOrder(orderId))!;
  }

  private async rollbackReservation(
    orderId: number,
    eventId: number,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(raffleNumbers)
        .set({
          status: 'disponivel',
          orderId: null,
          buyerName: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(raffleNumbers.eventId, eventId),
            eq(raffleNumbers.orderId, orderId),
            eq(raffleNumbers.status, 'reservado'),
          ),
        );

      await tx
        .update(orders)
        .set({ status: 'cancelled', statusReason: 'pix_creation_failed' })
        .where(and(eq(orders.id, orderId), eq(orders.status, 'pending')));
    });
    this.emitReleased([{ id: orderId, eventId }]);
  }

  private emitReleased(rows: Array<{ id: number; eventId: number }>): void {
    const byEvent = new Map<number, number[]>();
    for (const r of rows) {
      const list = byEvent.get(r.eventId) ?? [];
      list.push(r.id);
      byEvent.set(r.eventId, list);
    }
    for (const [eventId, orderIds] of byEvent) {
      this.bus.emit('order.released', { eventId, orderIds });
    }
  }

  private isPastGrace(order: OrderRow, now = Date.now()): boolean {
    return (
      order.status === 'pending' &&
      order.expiresAt !== null &&
      order.expiresAt.getTime() < now - EXPIRY_GRACE_MS
    );
  }

  private async findOrder(id: number): Promise<OrderRow | null> {
    const [order] = await this.db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);
    return order ?? null;
  }

  private async toResponse(
    order: OrderRow,
    opts: { includeToken?: boolean } = {},
  ): Promise<OrderResponse> {
    const numbers = await this.db
      .select({
        id: raffleNumbers.id,
        status: raffleNumbers.status,
        buyerName: raffleNumbers.buyerName,
        orderId: raffleNumbers.orderId,
      })
      .from(raffleNumbers)
      .where(
        and(
          eq(raffleNumbers.eventId, order.eventId),
          inArray(raffleNumbers.id, order.numberIds),
        ),
      );

    numbers.sort((a, b) => a.id - b.id);
    const bonusCount = await this.countBonuses(order.id);

    return {
      id: order.id,
      status: order.status,
      buyerName: order.buyerName,
      source: order.source,
      totalCents: order.totalCents,
      numberIds: order.numberIds,
      pixCopyPaste: order.status === 'pending' ? order.pixCopyPaste : null,
      pixQrBase64: order.status === 'pending' ? order.pixQrBase64 : null,
      expiresAt: order.expiresAt ? order.expiresAt.toISOString() : null,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
      bonus: bonusCount > 0,
      bonusCount,
      ...(opts.includeToken && order.publicToken
        ? { publicToken: order.publicToken }
        : {}),
      // Só expõe o nome de quem é dono do número por ESTE pedido.
      numbers: numbers.map((n) => ({
        id: n.id,
        status: n.status,
        buyerName: n.orderId === order.id ? n.buyerName : null,
      })),
    };
  }

  private computeFee(amountCents: number): number {
    return Math.round(amountCents * (platformFeePercent() / 100));
  }
}

export type { EventRef };
