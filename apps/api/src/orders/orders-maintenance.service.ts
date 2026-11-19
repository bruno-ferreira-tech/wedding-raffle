import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { OrdersService } from './orders.service';

const SWEEP_INTERVAL_MS = 30_000;
const EXPIRE_BATCH = 200;
const RECONCILE_BATCH = 25;
/** Só confere no provedor pedidos com pelo menos 1 minuto de vida. */
const RECONCILE_MIN_AGE_MS = 60_000;
/** Não reconfere o mesmo pedido antes disso. */
const RECONCILE_COOLDOWN_MS = 90_000;

/**
 * Rotina em segundo plano que mantém a cartela saudável:
 *
 * 1. Expira reservas vencidas e devolve os números (antes isso rodava a cada
 *    POST /orders, varrendo todos os casamentos dentro da requisição do
 *    convidado; com 100 pessoas comprando juntas era um gargalo).
 * 2. Antes de expirar, pergunta ao provedor se o PIX foi pago, para não
 *    perder um pagamento cujo webhook se perdeu.
 * 3. Confere periodicamente pedidos pendentes no provedor (rede de segurança
 *    para webhook que nunca chega).
 *
 * Todas as operações são condicionais ao status atual, então é seguro rodar
 * em várias instâncias ao mesmo tempo.
 */
@Injectable()
export class OrdersMaintenance implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('OrdersMaintenance');
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> | null = null;
  private readonly lastChecked = new Map<number, number>();

  constructor(private readonly orders: OrdersService) {}

  onModuleInit(): void {
    if (process.env.DISABLE_ORDER_MAINTENANCE === 'true') return;
    this.timer = setInterval(() => void this.tick(), SWEEP_INTERVAL_MS);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.running?.catch(() => undefined);
  }

  /** Um ciclo. Público para testes e para rodar sob demanda. */
  tick(): Promise<void> {
    if (this.running) return this.running;
    this.running = this.runOnce()
      .catch((err: unknown) => {
        this.logger.error(`ciclo de manutenção falhou: ${String(err)}`);
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  private async runOnce(): Promise<void> {
    await this.expireDue();
    if (this.orders.supportsChargeLookup()) {
      await this.reconcilePending();
    }
  }

  private async expireDue(): Promise<void> {
    const candidates = await this.orders.findExpiredCandidates(EXPIRE_BATCH);
    if (candidates.length === 0) return;

    if (!this.orders.supportsChargeLookup()) {
      const n = await this.orders.expireOrders(candidates.map((c) => c.id));
      if (n > 0) this.logger.log(`${n} reserva(s) expirada(s)`);
      return;
    }

    for (const order of candidates) {
      try {
        await this.orders.settleExpiredOrder(order);
      } catch (err) {
        this.logger.warn(
          `pedido ${order.id}: falha ao resolver vencimento: ${String(err)}`,
        );
      }
    }
  }

  private async reconcilePending(): Promise<void> {
    const now = Date.now();
    for (const [id, at] of this.lastChecked) {
      if (now - at > RECONCILE_COOLDOWN_MS) this.lastChecked.delete(id);
    }

    const pending = await this.orders.findPendingForReconcile(
      RECONCILE_MIN_AGE_MS,
      RECONCILE_BATCH,
      [...this.lastChecked.keys()],
    );

    for (const order of pending) {
      this.lastChecked.set(order.id, now);
      try {
        const after = await this.orders.reconcilePending(order);
        if (after.status === 'paid') {
          this.logger.log(
            `pedido ${order.id} confirmado pelo reconciliador (webhook não chegou)`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `pedido ${order.id}: falha ao conferir no provedor: ${String(err)}`,
        );
      }
    }
  }
}
