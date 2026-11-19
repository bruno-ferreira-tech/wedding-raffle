import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

/** Pasta drizzle/ funciona rodando de src/ (tsx) e de dist/ (build). */
export function migrationsFolder(): string {
  const candidates = [
    join(__dirname, '..', '..', 'drizzle'),
    join(__dirname, '..', '..', '..', 'drizzle'),
    join(process.cwd(), 'drizzle'),
    join(process.cwd(), 'apps', 'api', 'drizzle'),
  ];
  const found = candidates.find((dir) =>
    existsSync(join(dir, 'meta', '_journal.json')),
  );
  if (!found) {
    throw new Error(
      `Pasta de migrações não encontrada. Procurei em: ${candidates.join(', ')}`,
    );
  }
  return found;
}

/**
 * Aplica as migrações com uma trava consultiva do Postgres: se várias
 * réplicas sobem juntas, só uma migra e as outras esperam.
 * Erro de migração derruba a subida (antes era engolido em silêncio e a API
 * rodava com schema velho).
 */
export async function runMigrations(): Promise<void> {
  const logger = new Logger('Migrations');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL é obrigatório');

  const client = postgres(url, { max: 1, onnotice: () => undefined });
  try {
    await client`select pg_advisory_lock(727274)`;
    await migrate(drizzle(client), { migrationsFolder: migrationsFolder() });
    logger.log('migrações aplicadas');
  } finally {
    await client`select pg_advisory_unlock(727274)`.catch(() => undefined);
    await client.end({ timeout: 5 });
  }
}
