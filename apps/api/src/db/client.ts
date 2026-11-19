import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { dbPoolMax } from '../config/env';
import * as schema from './schema';

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is required. Set it in apps/api/.env (see .env.example).',
    );
  }
  return url;
}

/**
 * Pool único por processo.
 *
 * - max: conexões simultâneas com o Postgres. 20 atende com folga ~100
 *   usuários simultâneos, porque cada requisição segura a conexão por poucos
 *   milissegundos. Ajuste com DB_POOL_MAX.
 * - idle_timeout: devolve conexões ociosas (importante em Postgres gerenciado
 *   com limite baixo de conexões).
 * - max_lifetime: recicla conexões para não acumular estado em proxies.
 * - connect_timeout: falha rápido se o banco cair, em vez de pendurar a fila.
 */
export const queryClient = postgres(requireDatabaseUrl(), {
  max: dbPoolMax(),
  idle_timeout: 30,
  max_lifetime: 60 * 30,
  connect_timeout: 10,
  onnotice: () => undefined,
  connection: {
    // As colunas são `timestamp` sem fuso. Sem isso, now() do banco grava no
    // horário local do servidor e o Node grava em UTC: datas ficavam com 3h
    // de diferença (createdAt x expiresAt) em servidor fora de UTC.
    TimeZone: 'UTC',
    // Nenhuma consulta da API deveria passar disso; evita conexão presa.
    statement_timeout: 15_000,
  },
});

export const db = drizzle(queryClient, { schema });

export async function closeDb(): Promise<void> {
  await queryClient.end({ timeout: 5 });
}
