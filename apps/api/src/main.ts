import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { validateEnv } from './config/env';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Falha na subida, com mensagem clara, se a configuração estiver errada.
  validateEnv();

  if (process.env.RUN_MIGRATIONS === 'true') {
    const { runMigrations } = await import('./db/migrate.js');
    await runMigrations();
  }

  // Importado depois da validação: o módulo do banco lê DATABASE_URL ao carregar.
  const { AppModule } = await import('./app.module.js');
  const { configureApp } = await import('./app-setup.js');

  // rawBody é necessário para validar a assinatura do webhook do Stripe.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });
  configureApp(app);

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
  await app.listen(port, '0.0.0.0');

  // Keep-alive maior que o do balanceador (ALB/nginx usam 60s) evita 502
  // intermitente por conexão fechada no meio da requisição.
  const server = app.getHttpServer();
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  logger.log(`API ouvindo na porta ${port}`);
}

process.on('unhandledRejection', (reason) => {
  new Logger('Process').error(
    `promise rejeitada sem tratamento: ${String(reason)}`,
  );
});

bootstrap().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
