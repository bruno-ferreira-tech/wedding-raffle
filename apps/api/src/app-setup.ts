import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { json, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { trustProxy } from './config/env';

const SLOW_REQUEST_MS = 1_000;

/**
 * Toda a configuração HTTP da API num lugar só. Usada pelo main.ts e pelos
 * testes e2e, para os testes rodarem exatamente o que vai para produção.
 */
export function configureApp(app: NestExpressApplication): void {
  app.set('trust proxy', trustProxy());
  app.disable('x-powered-by');

  app.use(
    helmet({
      // API JSON consumida por outro domínio (o site em Next.js).
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Respostas grandes comprimidas. SSE fica de fora: comprimir o stream
  // segura os eventos no buffer.
  app.use(
    compression({
      filter: (req: Request, res: Response) => {
        if (req.path === '/events') return false;
        const type = res.getHeader('Content-Type');
        if (typeof type === 'string' && type.includes('text/event-stream'))
          return false;
        return compression.filter(req, res);
      },
    }),
  );

  // Proxies como o nginx seguram respostas em buffer; isso quebra o SSE.
  app.use('/events', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Accel-Buffering', 'no');
    next();
  });

  // Log de requisições lentas: é aqui que aparece o gargalo antes de cair.
  const httpLogger = new Logger('HTTP');
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/events') return next();
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      if (ms >= SLOW_REQUEST_MS) {
        httpLogger.warn(
          `lenta: ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(0)}ms`,
        );
      }
    });
    next();
  });

  // A foto do desafio e a foto dos noivos chegam em base64 (até 5 MB de
  // imagem, ~6,7 MB em texto). Só essas rotas têm o limite maior; as outras
  // seguem em 100 kB.
  app.use(
    /^\/events\/by-slug\/[^/]+\/challenges\/photos$/,
    json({ limit: '7mb' }),
  );
  app.use(/^\/dashboard\/events\/\d+\/couple-photo$/, json({ limit: '7mb' }));
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: false });
  app.use(cookieParser());

  const webOriginEnv = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  const origins = webOriginEnv
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    origin: origins.length === 1 ? origins[0] : origins,
    credentials: true,
    maxAge: 600,
  });

  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}
