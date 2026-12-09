import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { AttemptLimiter } from '../common/attempt-limiter';
import { EventResolver } from '../common/event-resolver.service';
import { findPgErrorCode } from '../common/all-exceptions.filter';
import { DB, type Db, type Tx } from '../db/db.module';
import { eventPrizes, events, orders, raffleNumbers } from '../db/schema';
import { EVENT_BUS, type EventBus } from '../realtime/bus';
import {
  EventInputError,
  LIMITS,
  generatePadrinhoPin,
  parseOptionalDate,
  parseOptionalText,
  parseOptionalUrl,
  parsePin,
  parsePixKey,
  parsePixKeyType,
  parsePriceCents,
  parsePrizes,
  parseSlug,
  parseThemeId,
  parseTotalNumbers,
  requireText,
} from './event-input';
import { slugify } from './slug';

export type CreateEventDto = {
  title?: string;
  coupleNames: string;
  slug?: string;
  eventDate?: string;
  coverImageUrl?: string;
  welcomeMessage?: string;
  themeId?: string;
  totalNumbers?: number;
  ticketPriceCents?: number;
  padrinhoPin?: string;
  pixKey?: string;
  pixKeyType?: string;
  prizes?: Array<{ prizeIndex: number; label: string }>;
};

export type UpdateEventDto = {
  title?: string;
  /** Novo endereço da festa. Só muda antes da primeira venda. */
  slug?: string;
  coupleNames?: string;
  eventDate?: string | null;
  coverImageUrl?: string | null;
  welcomeMessage?: string | null;
  themeId?: string;
  ticketPriceCents?: number;
  padrinhoPin?: string;
  pixKey?: string | null;
  pixKeyType?: string | null;
  prizes?: Array<{ prizeIndex: number; label: string }>;
};

/** Falhas de PIN por (casamento, IP) e por casamento, em 15 minutos. */
const PIN_WINDOW_MS = 15 * 60_000;
const PIN_MAX_FAILURES_PER_IP = 8;
const PIN_MAX_FAILURES_PER_EVENT = 60;

function pinsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function wrapInput<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof EventInputError)
      throw new BadRequestException(err.message);
    throw err;
  }
}

@Injectable()
export class EventsService {
  private readonly pinByIp = new AttemptLimiter(
    PIN_MAX_FAILURES_PER_IP,
    PIN_WINDOW_MS,
  );
  private readonly pinByEvent = new AttemptLimiter(
    PIN_MAX_FAILURES_PER_EVENT,
    PIN_WINDOW_MS,
  );

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    private readonly resolver: EventResolver,
  ) {}

  async create(userId: number, dto: CreateEventDto) {
    const input = wrapInput(() => {
      const coupleNames = requireText(
        dto?.coupleNames,
        LIMITS.maxCoupleNames,
        'Nome dos noivos é obrigatório.',
      );
      return {
        coupleNames,
        title: requireText(
          dto.title || `Casamento ${coupleNames}`,
          LIMITS.maxTitle,
          'Título inválido.',
        ),
        eventDate: parseOptionalDate(dto.eventDate),
        coverImageUrl: parseOptionalUrl(dto.coverImageUrl),
        welcomeMessage: parseOptionalText(
          dto.welcomeMessage,
          LIMITS.maxWelcome,
        ),
        themeId: dto.themeId ? parseThemeId(dto.themeId) : 'champagne-navy',
        totalNumbers: parseTotalNumbers(dto.totalNumbers),
        ticketPriceCents: dto.ticketPriceCents
          ? parsePriceCents(dto.ticketPriceCents)
          : 2000,
        // Sem PIN informado, gera um aleatório em vez do antigo "1234".
        padrinhoPin: dto.padrinhoPin
          ? parsePin(dto.padrinhoPin)
          : generatePadrinhoPin(),
        pixKey: parsePixKey(dto.pixKey),
        pixKeyType: parsePixKeyType(dto.pixKeyType),
        prizes: dto.prizes ? parsePrizes(dto.prizes) : [],
      };
    });

    let baseSlug = dto.slug?.trim()
      ? slugify(dto.slug).slice(0, 60)
      : slugify(input.coupleNames).slice(0, 60);
    if (!baseSlug) baseSlug = `casamento-${Date.now().toString(36)}`;

    // O slug é único no banco. Se dois casais com o mesmo nome se cadastram
    // ao mesmo tempo, o segundo recebe sufixo em vez de erro 500.
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug =
        attempt === 0
          ? baseSlug
          : `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        return await this.db.transaction(async (tx) => {
          const [created] = await tx
            .insert(events)
            .values({
              userId,
              slug,
              title: input.title,
              coupleNames: input.coupleNames,
              eventDate: input.eventDate,
              coverImageUrl: input.coverImageUrl,
              welcomeMessage: input.welcomeMessage,
              themeId: input.themeId,
              totalNumbers: input.totalNumbers,
              ticketPriceCents: input.ticketPriceCents,
              padrinhoPin: input.padrinhoPin,
              pixKey: input.pixKey,
              pixKeyType: input.pixKeyType,
              salesStatus: 'open',
            })
            .returning();

          const numbers = Array.from(
            { length: input.totalNumbers },
            (_, i) => ({
              eventId: created.id,
              id: i + 1,
              status: 'disponivel' as const,
            }),
          );
          const CHUNK_SIZE = 1000;
          for (let i = 0; i < numbers.length; i += CHUNK_SIZE) {
            await tx
              .insert(raffleNumbers)
              .values(numbers.slice(i, i + CHUNK_SIZE));
          }

          if (input.prizes.length > 0) {
            await tx
              .insert(eventPrizes)
              .values(input.prizes.map((p) => ({ eventId: created.id, ...p })));
          }

          return created;
        });
      } catch (err) {
        if (findPgErrorCode(err) === '23505' && attempt < 4) continue;
        throw err;
      }
    }
    throw new HttpException(
      'Não foi possível gerar um endereço único.',
      HttpStatus.CONFLICT,
    );
  }

  async getPublicBySlug(slug: string) {
    const [event] = await this.db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        coupleNames: events.coupleNames,
        eventDate: events.eventDate,
        coverImageUrl: events.coverImageUrl,
        welcomeMessage: events.welcomeMessage,
        themeId: events.themeId,
        totalNumbers: events.totalNumbers,
        ticketPriceCents: events.ticketPriceCents,
        salesStatus: events.salesStatus,
      })
      .from(events)
      .where(eq(events.slug, slug))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Casamento não encontrado.');
    }

    const prizes = await this.db
      .select({
        id: eventPrizes.id,
        prizeIndex: eventPrizes.prizeIndex,
        label: eventPrizes.label,
      })
      .from(eventPrizes)
      .where(eq(eventPrizes.eventId, event.id))
      .orderBy(asc(eventPrizes.prizeIndex));

    return { ...event, prizes };
  }

  /**
   * Confere o PIN do padrinho com proteção contra força bruta: depois de
   * algumas falhas do mesmo IP (ou muitas no mesmo casamento) bloqueia por
   * alguns minutos com 429.
   */
  async verifyPadrinhoPin(slug: string, pin: unknown, clientIp = 'unknown') {
    const ipKey = `${slug}|${clientIp}`;
    const waitMs = Math.max(
      this.pinByIp.retryAfterMs(ipKey),
      this.pinByEvent.retryAfterMs(slug),
    );
    if (waitMs > 0) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: `Muitas tentativas de PIN. Tente de novo em ${Math.ceil(waitMs / 60_000)} min.`,
          retryAfterSeconds: Math.ceil(waitMs / 1000),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const [event] = await this.db
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        padrinhoPin: events.padrinhoPin,
      })
      .from(events)
      .where(eq(events.slug, slug))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Casamento não encontrado.');
    }

    const provided =
      typeof pin === 'string'
        ? pin.trim()
        : typeof pin === 'number'
          ? String(pin)
          : '';
    if (!provided || !pinsMatch(provided, event.padrinhoPin)) {
      this.pinByIp.recordFailure(ipKey);
      this.pinByEvent.recordFailure(slug);
      throw new ForbiddenException('PIN do padrinho incorreto.');
    }

    this.pinByIp.reset(ipKey);
    return {
      ok: true as const,
      eventId: event.id,
      slug: event.slug,
      title: event.title,
    };
  }

  async listByUser(userId: number) {
    return this.db
      .select()
      .from(events)
      .where(eq(events.userId, userId))
      .orderBy(asc(events.id));
  }

  async getDashboardEvent(userId: number, eventId: number) {
    const [event] = await this.db
      .select()
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);

    if (!event) {
      throw new NotFoundException('Evento não encontrado ou acesso negado.');
    }

    const prizes = await this.db
      .select()
      .from(eventPrizes)
      .where(eq(eventPrizes.eventId, eventId))
      .orderBy(asc(eventPrizes.prizeIndex));

    const [{ vendas }] = (await this.db.execute<{ vendas: number }>(
      sql`select count(*)::int as vendas from orders
        where event_id = ${eventId}
          and status in ('pending', 'paid', 'refund_required')`,
    )) as unknown as Array<{ vendas: number }>;

    // O endereço vai no QR Code das mesas e nos links já enviados: depois da
    // primeira venda ele fica fixo.
    return { ...event, prizes, slugEditable: Number(vendas) === 0 };
  }

  async assertOwner(userId: number, eventId: number): Promise<void> {
    const [row] = await this.db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.userId, userId)))
      .limit(1);
    if (!row) {
      throw new NotFoundException('Evento não encontrado ou acesso negado.');
    }
  }

  async update(userId: number, eventId: number, dto: UpdateEventDto) {
    const patch = wrapInput(() => {
      const d = dto ?? {};
      const out: Partial<typeof events.$inferInsert> = {};
      if (d.title !== undefined)
        out.title = requireText(d.title, LIMITS.maxTitle, 'Título inválido.');
      if (d.coupleNames !== undefined)
        out.coupleNames = requireText(
          d.coupleNames,
          LIMITS.maxCoupleNames,
          'Nome dos noivos é obrigatório.',
        );
      if (d.eventDate !== undefined)
        out.eventDate = parseOptionalDate(d.eventDate);
      if (d.coverImageUrl !== undefined)
        out.coverImageUrl = parseOptionalUrl(d.coverImageUrl);
      if (d.welcomeMessage !== undefined)
        out.welcomeMessage = parseOptionalText(
          d.welcomeMessage,
          LIMITS.maxWelcome,
        );
      if (d.themeId !== undefined && d.themeId !== '')
        out.themeId = parseThemeId(d.themeId);
      if (d.ticketPriceCents !== undefined && d.ticketPriceCents !== null)
        out.ticketPriceCents = parsePriceCents(d.ticketPriceCents);
      if (d.padrinhoPin !== undefined && d.padrinhoPin !== '')
        out.padrinhoPin = parsePin(d.padrinhoPin);
      if (d.pixKey !== undefined) out.pixKey = parsePixKey(d.pixKey);
      if (
        d.pixKeyType !== undefined &&
        d.pixKeyType !== null &&
        d.pixKeyType !== ''
      )
        out.pixKeyType = parsePixKeyType(d.pixKeyType);
      const prizes = d.prizes !== undefined ? parsePrizes(d.prizes) : undefined;
      const slug =
        d.slug !== undefined && d.slug !== null && d.slug !== ''
          ? parseSlug(d.slug)
          : undefined;
      return { fields: out, prizes, slug };
    });

    let oldSlug: string | null = null;
    let result: typeof events.$inferSelect;
    try {
      result = await this.db.transaction(async (tx) => {
        if (patch.slug !== undefined) {
          oldSlug = await this.prepareSlugChange(
            tx,
            userId,
            eventId,
            patch.slug,
          );
        }

        const [updated] = await tx
          .update(events)
          .set({
            ...patch.fields,
            ...(oldSlug !== null ? { slug: patch.slug } : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(events.id, eventId), eq(events.userId, userId)))
          .returning();

        if (!updated) {
          throw new NotFoundException('Evento não encontrado.');
        }

        if (patch.prizes) {
          await tx.delete(eventPrizes).where(eq(eventPrizes.eventId, eventId));
          if (patch.prizes.length > 0) {
            await tx
              .insert(eventPrizes)
              .values(patch.prizes.map((p) => ({ eventId, ...p })));
          }
        }

        return updated;
      });
    } catch (err) {
      if (patch.slug !== undefined && findPgErrorCode(err) === '23505') {
        throw new ConflictException(
          'Esse endereço já está em uso. Tente outro.',
        );
      }
      throw err;
    }

    if (oldSlug !== null) this.resolver.forgetSlug(oldSlug);
    return result;
  }

  /**
   * Confere se o endereço pode mudar e devolve o antigo, ou null se o novo é
   * igual ao atual. Trava a linha do evento: a compra segura FOR SHARE nela,
   * então nenhuma venda começa enquanto o endereço está sendo trocado.
   */
  private async prepareSlugChange(
    tx: Tx,
    userId: number,
    eventId: number,
    newSlug: string,
  ): Promise<string | null> {
    const [current] = (await tx.execute<{ slug: string }>(
      sql`select slug from events
        where id = ${eventId} and user_id = ${userId}
        for update`,
    )) as unknown as Array<{ slug: string }>;
    if (!current) {
      throw new NotFoundException('Evento não encontrado.');
    }
    if (current.slug === newSlug) return null;

    const [{ vendas }] = (await tx.execute<{ vendas: number }>(
      sql`select count(*)::int as vendas from orders
        where event_id = ${eventId}
          and status in ('pending', 'paid', 'refund_required')`,
    )) as unknown as Array<{ vendas: number }>;
    if (Number(vendas) > 0) {
      throw new ConflictException(
        'O endereço só pode mudar antes da primeira venda: ele já está no QR Code e nos links dos convidados.',
      );
    }
    return current.slug;
  }

  /** Abre/fecha vendas de um casamento do casal logado. */
  async setSalesStatus(userId: number, eventId: number, status: unknown) {
    await this.assertOwner(userId, eventId);
    return this.setSalesStatusForEvent(eventId, status);
  }

  /**
   * Abre/fecha vendas sem checar dono (uso administrativo). Ao fechar, as
   * reservas pendentes são canceladas e os números voltam para a cartela, tudo
   * na mesma transação. O UPDATE na linha do evento espera as reservas em
   * andamento (que seguram FOR SHARE) terminarem, então nenhuma reserva
   * "escapa" do fechamento.
   */
  async setSalesStatusForEvent(eventId: number, status: unknown) {
    if (status !== 'open' && status !== 'closed') {
      throw new BadRequestException("status deve ser 'open' ou 'closed'");
    }

    const result = await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(events)
        .set({ salesStatus: status, updatedAt: new Date() })
        .where(eq(events.id, eventId))
        .returning({ salesStatus: events.salesStatus });

      if (!updated) {
        throw new NotFoundException('Evento não encontrado.');
      }

      let cancelledIds: number[] = [];
      if (status === 'closed') {
        const cancelled = await tx
          .update(orders)
          .set({ status: 'cancelled', statusReason: 'sales_closed' })
          .where(and(eq(orders.eventId, eventId), eq(orders.status, 'pending')))
          .returning({ id: orders.id });
        cancelledIds = cancelled.map((c) => c.id);

        if (cancelledIds.length > 0) {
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
                inArray(raffleNumbers.orderId, cancelledIds),
                eq(raffleNumbers.status, 'reservado'),
              ),
            );
        }
      }
      return { salesStatus: updated.salesStatus, cancelledIds };
    });

    this.bus.emit('sales.updated', {
      salesStatus: result.salesStatus,
      eventId,
    });
    if (result.cancelledIds.length > 0) {
      this.bus.emit('order.released', {
        eventId,
        orderIds: result.cancelledIds,
      });
    }

    return { salesStatus: result.salesStatus };
  }
}
