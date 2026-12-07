import { createHmac } from 'node:crypto';
import {
  buildManifest,
  parseSignatureHeader,
  verifyMercadoPagoSignature,
} from './mercadopago-webhook';

const SECRET = 'segredo-do-webhook';

function sign(dataId: string, requestId: string, ts: string): string {
  const v1 = createHmac('sha256', SECRET)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return `ts=${ts},v1=${v1}`;
}

describe('assinatura do webhook do Mercado Pago', () => {
  it('monta o manifesto no formato da documentação', () => {
    expect(buildManifest('123', 'req-1', '1700')).toBe(
      'id:123;request-id:req-1;ts:1700;',
    );
  });

  it('omite partes ausentes do manifesto', () => {
    expect(buildManifest(undefined, undefined, '1700')).toBe('ts:1700;');
    expect(buildManifest('ABC9', undefined, '1')).toBe('id:abc9;ts:1;');
  });

  it('id de order (ORD...) entra em minúsculas e a assinatura confere', () => {
    expect(buildManifest('ORD01JQ4S4KY8', 'req-1', '1700')).toBe(
      'id:ord01jq4s4ky8;request-id:req-1;ts:1700;',
    );
    expect(
      verifyMercadoPagoSignature({
        signatureHeader: sign('ord01jq4s4ky8', 'req-1', '1700'),
        requestId: 'req-1',
        dataId: 'ORD01JQ4S4KY8',
        secret: SECRET,
      }),
    ).toBe(true);
  });

  it('lê ts e v1 do cabeçalho, com ou sem espaços', () => {
    const v1 = 'a'.repeat(64);
    expect(parseSignatureHeader(`ts=1700, v1=${v1}`)).toEqual({
      ts: '1700',
      v1,
    });
    expect(parseSignatureHeader('ts=1700')).toBeNull();
    expect(parseSignatureHeader('lixo')).toBeNull();
    expect(parseSignatureHeader(undefined)).toBeNull();
  });

  it('aceita assinatura correta', () => {
    expect(
      verifyMercadoPagoSignature({
        signatureHeader: sign('98765', 'req-1', '1700000000'),
        requestId: 'req-1',
        dataId: '98765',
        secret: SECRET,
      }),
    ).toBe(true);
  });

  it('recusa assinatura de outro pagamento, outra requisição ou outra chave', () => {
    const header = sign('98765', 'req-1', '1700000000');
    const base = {
      signatureHeader: header,
      requestId: 'req-1',
      dataId: '98765',
      secret: SECRET,
    };
    expect(verifyMercadoPagoSignature({ ...base, dataId: '11111' })).toBe(
      false,
    );
    expect(verifyMercadoPagoSignature({ ...base, requestId: 'req-2' })).toBe(
      false,
    );
    expect(verifyMercadoPagoSignature({ ...base, secret: 'outra' })).toBe(
      false,
    );
    expect(
      verifyMercadoPagoSignature({ ...base, signatureHeader: undefined }),
    ).toBe(false);
  });
});
