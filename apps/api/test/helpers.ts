import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import { configureApp } from '../src/app-setup';
import { AppModule } from '../src/app.module';

export type TestApp = {
  app: NestExpressApplication;
  base: string;
  sql: postgres.Sql;
  close: () => Promise<void>;
};

/**
 * Sobe a API de verdade (mesma configuração de produção) numa porta livre.
 * `customize` permite trocar provedores, como o de pagamento, por dublês.
 */
export async function startApp(
  customize?: (builder: TestingModuleBuilder) => TestingModuleBuilder,
): Promise<TestApp> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const moduleRef = await (customize ? customize(builder) : builder).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    rawBody: true,
    logger: ['error'],
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  const sql = postgres(process.env.DATABASE_URL!, {
    max: 2,
    onnotice: () => undefined,
  });
  return {
    app,
    base: `http://127.0.0.1:${port}`,
    sql,
    close: async () => {
      await sql.end();
      await app.close();
    },
  };
}

let ipCounter = 1;
/** Um IP diferente por chamada, como convidados em celulares distintos. */
export function nextIp(): string {
  const n = ipCounter++;
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

export type ApiResult<T = any> = { status: number; json: T };

export function client(base: string) {
  return async function api<T = any>(
    method: string,
    path: string,
    body?: unknown,
    opts: { headers?: Record<string, string>; ip?: string } = {},
  ): Promise<ApiResult<T>> {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': opts.ip ?? nextIp(),
        ...opts.headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      /* sem corpo */
    }
    return { status: res.status, json };
  };
}

export function tally(rs: Array<{ status: number }>): Record<number, number> {
  return rs.reduce<Record<number, number>>((m, r) => {
    m[r.status] = (m[r.status] ?? 0) + 1;
    return m;
  }, {});
}

export function has5xx(rs: Array<{ status: number }>): boolean {
  return rs.some((r) => r.status >= 500);
}

/** Cadastra um casal e devolve o header de autorização. */
export async function registerCouple(
  base: string,
  tag: string,
): Promise<Record<string, string>> {
  const res = await fetch(base + '/auth/register', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': nextIp(),
    },
    body: JSON.stringify({
      name: `Casal ${tag}`,
      email: `casal-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@teste.local`,
      password: 'segredo123',
    }),
  });
  if (res.status !== 201) throw new Error(`cadastro falhou: ${res.status}`);
  const token = /wr_couple_session=([^;]+)/.exec(
    res.headers.get('set-cookie') ?? '',
  )?.[1];
  if (!token) throw new Error('cadastro sem cookie de sessão');
  return { authorization: `Bearer ${token}` };
}
