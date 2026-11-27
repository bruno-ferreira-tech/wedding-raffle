export type RealtimeEventName =
  | 'order.reserved'
  | 'order.released'
  | 'sale.completed'
  | 'sales.updated'
  | 'draw.winner'
  | 'challenge.submitted'
  | 'challenge.approved'
  | 'challenge.removed';

/** Todo evento carrega eventId: é ele que isola um casamento do outro. */
export type RealtimePayloadByEvent = {
  'order.reserved': { orderId: number; numberIds: number[]; eventId: number };
  'order.released': { orderIds: number[]; eventId: number };
  'sale.completed': { orderId: number; numberIds: number[]; eventId: number };
  'sales.updated': { salesStatus: 'open' | 'closed'; eventId: number };
  'draw.winner': {
    prizeIndex: number;
    prizeLabel: string;
    numberId: number;
    buyerName: string;
    eventId: number;
  };
  /** Foto nova na fila do padrinho; pending é o tamanho da fila. */
  'challenge.submitted': { pending: number; eventId: number };
  /** Foto aprovada: o telão busca o mural e mostra. */
  'challenge.approved': { photoId: number; eventId: number };
  /** Foto tirada do telão pelo padrinho. */
  'challenge.removed': { photoId: number; eventId: number };
};

export const REALTIME_EVENT_NAMES: RealtimeEventName[] = [
  'order.reserved',
  'order.released',
  'sale.completed',
  'sales.updated',
  'draw.winner',
  'challenge.submitted',
  'challenge.approved',
  'challenge.removed',
];

type Handler<E extends RealtimeEventName> = (
  payload: RealtimePayloadByEvent[E],
) => void;

/** Função que leva o evento para outras instâncias (ex.: Postgres NOTIFY). */
export type BusTransport = <E extends RealtimeEventName>(
  event: E,
  payload: RealtimePayloadByEvent[E],
) => Promise<void>;

/**
 * Pub/sub do tempo real (SSE do telão e da cartela).
 *
 * Por padrão entrega só dentro do processo. Quando REALTIME_DRIVER=postgres,
 * o PgRealtimeBridge instala um transporte que publica via NOTIFY e todas as
 * instâncias recebem via LISTEN, então dá para rodar várias réplicas da API
 * atrás de um balanceador sem perder eventos.
 */
export class EventBus {
  private readonly listeners = new Map<
    RealtimeEventName,
    Set<Handler<RealtimeEventName>>
  >();
  private transport: BusTransport | null = null;

  on<E extends RealtimeEventName>(event: E, handler: Handler<E>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  setTransport(transport: BusTransport | null): void {
    this.transport = transport;
  }

  /**
   * Publica um evento. Nunca lança: falha de tempo real não pode derrubar
   * uma venda que já foi gravada no banco.
   */
  emit<E extends RealtimeEventName>(
    event: E,
    payload: RealtimePayloadByEvent[E],
  ): void {
    if (this.transport) {
      this.transport(event, payload).catch(() => {
        // Se o NOTIFY falhar, ao menos os clientes desta instância recebem.
        this.dispatchLocal(event, payload);
      });
      return;
    }
    this.dispatchLocal(event, payload);
  }

  /** Entrega para os assinantes deste processo. */
  dispatchLocal<E extends RealtimeEventName>(
    event: E,
    payload: RealtimePayloadByEvent[E],
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        (handler as Handler<E>)(payload);
      } catch {
        // Um assinante com problema não impede os outros de receber.
      }
    }
  }

  listenerCount(): number {
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }
}

export const eventBus = new EventBus();
export const EVENT_BUS = Symbol('EVENT_BUS');
