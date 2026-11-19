/**
 * Cache curtíssimo com coalescência de requisições simultâneas.
 *
 * Problema que resolve: cada compra dispara um evento SSE e TODAS as páginas
 * de compra abertas recarregam a cartela (até 5 mil números) e o placar. Com
 * 100 convidados, uma compra vira 200 consultas pesadas no mesmo segundo.
 *
 * Com este cache:
 * - requisições simultâneas para a mesma chave compartilham UMA consulta;
 * - o resultado vale por `ttlMs`, então o banco recebe no máximo ~1 consulta
 *   por intervalo por casamento, não importa quantos clientes;
 * - `invalidate` é chamado quando há venda, para não servir dado velho além
 *   do necessário.
 */
type Entry<T> = {
  value?: T;
  expiresAt: number;
  inflight?: Promise<T>;
  generation: number;
};

export class CoalescingCache<T> {
  private readonly entries = new Map<string, Entry<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 10_000,
  ) {}

  get(key: string, load: () => Promise<T>, now = Date.now()): Promise<T> {
    const existing = this.entries.get(key);
    if (existing?.value !== undefined && existing.expiresAt > now) {
      return Promise.resolve(existing.value);
    }
    if (existing?.inflight) {
      return existing.inflight;
    }

    if (!existing && this.entries.size >= this.maxEntries) {
      this.entries.clear();
    }

    const entry: Entry<T> = existing ?? { expiresAt: 0, generation: 0 };
    entry.generation += 1;
    const generation = entry.generation;

    const promise = load().then(
      (value) => {
        // Só grava se ninguém invalidou enquanto a consulta rodava.
        if (entry.generation === generation) {
          entry.value = value;
          entry.expiresAt = Date.now() + this.ttlMs;
          entry.inflight = undefined;
        }
        return value;
      },
      (err: unknown) => {
        if (entry.generation === generation) {
          entry.inflight = undefined;
        }
        throw err;
      },
    );

    entry.inflight = promise;
    this.entries.set(key, entry);
    return promise;
  }

  invalidate(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.generation += 1;
    entry.value = undefined;
    entry.expiresAt = 0;
    entry.inflight = undefined;
  }

  clear(): void {
    this.entries.clear();
  }
}
