import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PG_CLIENT, type PgClient } from './db/db.module';

/**
 * /health      → o processo está vivo (liveness).
 * /health/ready → o processo consegue falar com o banco (readiness). É este
 *                 que o balanceador deve usar para tirar a instância do ar.
 */
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@Inject(PG_CLIENT) private readonly sql: PgClient) {}

  @Get('ready')
  async ready(): Promise<{ ok: true; db: 'up'; latencyMs: number }> {
    const started = Date.now();
    try {
      await Promise.race([
        this.sql`select 1`,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 3_000),
        ),
      ]);
    } catch {
      throw new ServiceUnavailableException({ ok: false, db: 'down' });
    }
    return { ok: true, db: 'up', latencyMs: Date.now() - started };
  }
}
