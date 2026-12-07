import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import postgres from 'postgres';

/**
 * Sobe um Postgres descartável (binário via npm, sem Docker) numa pasta
 * temporária, aplica as migrações e o seed. Para usar um banco seu, defina
 * TEST_DATABASE_URL (ATENÇÃO: os testes apagam e recriam dados).
 */
export default async function globalSetup(): Promise<void> {
  let url = process.env.TEST_DATABASE_URL;

  if (!url) {
    const port = Number(process.env.TEST_PG_PORT ?? 55433);
    const pg = new EmbeddedPostgres({
      databaseDir: mkdtempSync(join(tmpdir(), 'wr-e2e-pg-')),
      user: 'postgres',
      password: 'postgres',
      port,
      persistent: false,
      onLog: () => undefined,
      postgresFlags: ['-c', 'max_connections=200'],
    });
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('wedding_raffle_e2e');
    (globalThis as { __E2E_PG__?: EmbeddedPostgres }).__E2E_PG__ = pg;
    url = `postgres://postgres:postgres@localhost:${port}/wedding_raffle_e2e`;
  }

  process.env.E2E_DATABASE_URL = url;
  process.env.DATABASE_URL = url;
  process.env.SESSION_SECRET ??=
    'segredo-dos-testes-e2e-com-mais-de-32-caracteres';

  // Banco limpo a cada execução.
  const sql = postgres(url, { max: 1, onnotice: () => undefined });
  await sql.unsafe(
    'drop schema if exists public cascade; create schema public; drop schema if exists drizzle cascade;',
  );
  await sql.end();

  // require (e não import estático): o cliente do banco lê DATABASE_URL ao
  // carregar, então só pode ser carregado depois de definir a URL acima.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { runMigrations } =
    require('../src/db/migrate') as typeof import('../src/db/migrate');
  await runMigrations();

  const { seedDemo } =
    require('../src/db/seed-data') as typeof import('../src/db/seed-data');
  const { closeDb } =
    require('../src/db/client') as typeof import('../src/db/client');
  /* eslint-enable @typescript-eslint/no-require-imports */
  await seedDemo();
  await closeDb();
}
