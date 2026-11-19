import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { closeDb, db, queryClient } from './client';

export const DB = Symbol('DB');
export const PG_CLIENT = Symbol('PG_CLIENT');
export type Db = typeof db;
export type PgClient = typeof queryClient;
/** Transação do Drizzle, para funções que rodam dentro de db.transaction. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

@Global()
@Module({
  providers: [
    { provide: DB, useValue: db },
    { provide: PG_CLIENT, useValue: queryClient },
  ],
  exports: [DB, PG_CLIENT],
})
export class DbModule implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    await closeDb();
  }
}
