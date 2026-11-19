import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

type PgLikeError = { code?: unknown };

/** Procura um erro do Postgres dentro da cadeia `cause` (o Drizzle embrulha). */
export function findPgErrorCode(err: unknown): string | null {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current; depth++) {
    const candidate = current as PgLikeError & { cause?: unknown };
    if (
      typeof candidate.code === 'string' &&
      /^[0-9A-Z]{5}$/.test(candidate.code)
    ) {
      return candidate.code;
    }
    current = candidate.cause;
  }
  return null;
}

/**
 * Traduz erros do banco em respostas HTTP corretas. Nunca vaza stack trace
 * ou SQL para o cliente.
 */
export function mapPgError(
  err: unknown,
): { status: number; message: string } | null {
  switch (findPgErrorCode(err)) {
    case '23505': // unique_violation
      return {
        status: HttpStatus.CONFLICT,
        message: 'Registro duplicado. Atualize a página e tente de novo.',
      };
    case '40P01': // deadlock_detected
    case '40001': // serialization_failure
    case '55P03': // lock_not_available
      return {
        status: HttpStatus.CONFLICT,
        message: 'Muita gente mexendo nisso ao mesmo tempo. Tente de novo.',
      };
    case '23503': // foreign_key_violation
      return { status: HttpStatus.CONFLICT, message: 'Referência inválida.' };
    case '22P02': // invalid_text_representation
    case '22003': // numeric_value_out_of_range
    case '22007': // invalid_datetime_format
    case '22008': // datetime_field_overflow
      return { status: HttpStatus.BAD_REQUEST, message: 'Dado inválido.' };
    case '57014': // query_canceled (statement_timeout)
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'O servidor demorou para responder. Tente de novo.',
      };
    case '53300': // too_many_connections
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        message: 'Servidor ocupado. Tente de novo em instantes.',
      };
    default:
      return null;
  }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    if (res.headersSent) {
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (status >= 500) {
        this.logger.error(
          `${req.method} ${req.originalUrl} -> ${status}: ${exception.message}`,
        );
      }
      res
        .status(status)
        .json(
          typeof body === 'string'
            ? { statusCode: status, message: body }
            : body,
        );
      return;
    }

    const mapped = mapPgError(exception);
    if (mapped) {
      const code = findPgErrorCode(exception);
      if (mapped.status >= 500) {
        this.logger.error(
          `${req.method} ${req.originalUrl} -> ${mapped.status} (pg ${code})`,
        );
      } else {
        this.logger.warn(
          `${req.method} ${req.originalUrl} -> ${mapped.status} (pg ${code})`,
        );
      }
      res
        .status(mapped.status)
        .json({ statusCode: mapped.status, message: mapped.message });
      return;
    }

    // body-parser: JSON malformado ou corpo grande demais.
    const typed = exception as { type?: string };
    if (typed?.type === 'entity.parse.failed') {
      res.status(400).json({ statusCode: 400, message: 'JSON inválido.' });
      return;
    }
    if (typed?.type === 'entity.too.large') {
      res
        .status(413)
        .json({ statusCode: 413, message: 'Requisição grande demais.' });
      return;
    }

    this.logger.error(
      `${req.method} ${req.originalUrl} -> 500`,
      exception instanceof Error ? exception.stack : String(exception),
    );
    res
      .status(500)
      .json({ statusCode: 500, message: 'Erro interno. Tente de novo.' });
  }
}
