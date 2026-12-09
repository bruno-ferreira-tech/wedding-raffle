import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { defaultEventId } from '../config/env';
import { DB, type Db } from '../db/db.module';
import { events } from '../db/schema';

export type EventRef = string | number | null | undefined;

/**
 * Traduz slug ou id em um evento existente.
 *
 * Regra de isolamento entre casamentos: se o cliente informou um slug ou id
 * que não existe, a resposta é 404. Nunca cai silenciosamente no evento 1,
 * que era o comportamento antigo e misturava dados de casais diferentes.
 *
 * Só quando nada é informado (rotas legadas /telao e /padrinho) é que
 * se usa DEFAULT_EVENT_ID.
 */
@Injectable()
export class EventResolver {
  private static readonly TTL_MS = 5 * 60_000;
  private static readonly CACHE_MAX = 5_000;

  /**
   * slug → id. O slug só muda antes da primeira venda, e quem muda chama
   * forgetSlug; o endereço antigo deixa de funcionar na hora.
   */
  private readonly slugCache = new Map<string, { id: number; at: number }>();
  /** ids já confirmados como existentes. */
  private readonly idCache = new Map<number, number>();

  constructor(@Inject(DB) private readonly db: Db) {}

  /** Pega o primeiro candidato preenchido (query, body etc.). */
  static pick(...candidates: unknown[]): EventRef {
    for (const c of candidates) {
      if (typeof c === 'number' && Number.isInteger(c) && c > 0) return c;
      if (typeof c === 'string' && c.trim() !== '') return c.trim();
    }
    return undefined;
  }

  async resolveId(ref: EventRef): Promise<number> {
    if (ref === undefined || ref === null || ref === '') {
      const fallback = defaultEventId();
      if (fallback === null) {
        throw new BadRequestException('Informe o casamento (slug).');
      }
      return this.assertExists(fallback);
    }

    if (typeof ref === 'number' || /^\d+$/.test(ref)) {
      const id = Number(ref);
      if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
        throw new NotFoundException('Casamento não encontrado.');
      }
      return this.assertExists(id);
    }

    if (ref.length > 120) {
      throw new NotFoundException('Casamento não encontrado.');
    }

    const cached = this.slugCache.get(ref);
    if (cached && Date.now() - cached.at < EventResolver.TTL_MS) {
      return cached.id;
    }

    const [row] = await this.db
      .select({ id: events.id })
      .from(events)
      .where(eq(events.slug, ref))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Casamento não encontrado.');
    }

    if (this.slugCache.size >= EventResolver.CACHE_MAX) this.slugCache.clear();
    this.slugCache.set(ref, { id: row.id, at: Date.now() });
    return row.id;
  }

  /** Esquece um slug que deixou de existir (o casal trocou o endereço). */
  forgetSlug(slug: string): void {
    this.slugCache.delete(slug);
  }

  private async assertExists(id: number): Promise<number> {
    const at = this.idCache.get(id);
    if (at && Date.now() - at < EventResolver.TTL_MS) return id;

    const [row] = await this.db
      .select({ id: events.id })
      .from(events)
      .where(eq(events.id, id))
      .limit(1);
    if (!row) {
      throw new NotFoundException('Casamento não encontrado.');
    }
    if (this.idCache.size >= EventResolver.CACHE_MAX) this.idCache.clear();
    this.idCache.set(id, Date.now());
    return id;
  }
}
