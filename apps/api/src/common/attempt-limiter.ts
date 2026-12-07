/**
 * Contador de tentativas com falha em janela deslizante, em memória.
 *
 * Usado no PIN do padrinho: 4 dígitos são só 10 mil combinações, então sem
 * isso alguém descobre o PIN em minutos e marca números como pagos de graça.
 * Só falhas contam; quem acerta não é penalizado.
 *
 * Em memória por processo. Com várias instâncias o limite efetivo vira
 * limite × instâncias, o que ainda torna a força bruta inviável.
 */
export class AttemptLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly maxFailures: number,
    private readonly windowMs: number,
    private readonly maxKeys = 50_000,
  ) {}

  /** Quantos ms faltam para liberar, ou 0 se pode tentar. */
  retryAfterMs(key: string, now = Date.now()): number {
    const list = this.prune(key, now);
    if (list.length < this.maxFailures) return 0;
    return Math.max(1, list[0] + this.windowMs - now);
  }

  recordFailure(key: string, now = Date.now()): void {
    if (!this.failures.has(key) && this.failures.size >= this.maxKeys) {
      this.sweep(now);
      if (this.failures.size >= this.maxKeys) {
        // Proteção de memória: descarta a chave mais antiga.
        const oldest: string | undefined = this.failures.keys().next().value as
          string | undefined;
        if (oldest !== undefined) this.failures.delete(oldest);
      }
    }
    const list = this.prune(key, now);
    list.push(now);
    this.failures.set(key, list);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  private prune(key: string, now: number): number[] {
    const list = this.failures.get(key);
    if (!list) return [];
    const fresh = list.filter((t) => now - t < this.windowMs);
    if (fresh.length === 0) {
      this.failures.delete(key);
    } else if (fresh.length !== list.length) {
      this.failures.set(key, fresh);
    }
    return fresh;
  }

  private sweep(now: number): void {
    for (const key of [...this.failures.keys()]) this.prune(key, now);
  }
}
