import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { Request, Response } from 'express';

/**
 * Resposta JSON pronta para enviar: texto, versão gzip e ETag.
 *
 * Cartela e placar são lidos por todo mundo e mudam pouco. Serializar e
 * comprimir UMA vez por mudança (em vez de a cada requisição) tira o
 * JSON.stringify e o gzip de 67 KB do caminho quente, que eram o que mais
 * consumia CPU no teste de carga.
 */
export type Serialized<T> = {
  value: T;
  json: Buffer;
  gzip: Buffer;
  etag: string;
};

export function serialize<T>(value: T): Serialized<T> {
  const json = Buffer.from(JSON.stringify(value));
  const etag = `"${createHash('sha1').update(json).digest('base64url')}"`;
  return { value, json, gzip: gzipSync(json, { level: 6 }), etag };
}

export function sendSerialized<T>(
  req: Request,
  res: Response,
  payload: Serialized<T>,
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  // Navegador sempre revalida, mas só baixa de novo se mudou (304).
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('ETag', payload.etag);
  res.setHeader('Vary', 'Accept-Encoding');

  if (req.headers['if-none-match'] === payload.etag) {
    res.status(304).end();
    return;
  }

  const acceptsGzip = /\bgzip\b/.test(
    String(req.headers['accept-encoding'] ?? ''),
  );
  if (acceptsGzip) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', String(payload.gzip.length));
    res.status(200).end(payload.gzip);
    return;
  }
  res.setHeader('Content-Length', String(payload.json.length));
  res.status(200).end(payload.json);
}
