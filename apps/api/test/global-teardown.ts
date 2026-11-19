import type EmbeddedPostgres from 'embedded-postgres';

export default async function globalTeardown(): Promise<void> {
  const pg = (globalThis as { __E2E_PG__?: EmbeddedPostgres }).__E2E_PG__;
  if (pg) await pg.stop();
}
