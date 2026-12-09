import {
  RESERVATION_MINUTES,
  parseCreateOrderInput,
  reservationExpiresAt,
} from './order-validation';

describe('parseCreateOrderInput', () => {
  it('accepts a trimmed name and unique ids, returned sorted', () => {
    expect(
      parseCreateOrderInput({ buyerName: '  Ana  ', numberIds: [2000, 1, 42] }),
    ).toEqual({ buyerName: 'Ana', quantity: 3, numberIds: [1, 42, 2000] });
  });

  it('rejects empty or whitespace-only name', () => {
    expect(() =>
      parseCreateOrderInput({ buyerName: '', numberIds: [1] }),
    ).toThrow(/nome/i);
    expect(() =>
      parseCreateOrderInput({ buyerName: '   ', numberIds: [1] }),
    ).toThrow(/nome/i);
  });

  it('rejects missing or empty numberIds', () => {
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: [] }),
    ).toThrow(/número/i);
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: undefined }),
    ).toThrow(/número/i);
  });

  it('rejects non-integers, duplicates, and out-of-range ids', () => {
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: [1.5] }),
    ).toThrow(/inválid/i);
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: [0] }),
    ).toThrow(/inválid/i);
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: [5001] }),
    ).toThrow(/inválid/i);
    expect(() =>
      parseCreateOrderInput({ buyerName: 'Ana', numberIds: [1, 1] }),
    ).toThrow(/duplicad/i);
  });
});

describe('limites por casamento', () => {
  it('respeita o tamanho da cartela do evento', () => {
    expect(() =>
      parseCreateOrderInput(
        { buyerName: 'Ana', numberIds: [301] },
        { maxNumberId: 300 },
      ),
    ).toThrow(/inválid/i);
    expect(
      parseCreateOrderInput(
        { buyerName: 'Ana', numberIds: [300] },
        { maxNumberId: 300 },
      ).numberIds,
    ).toEqual([300]);
  });

  it('limita a quantidade de números por pedido', () => {
    const ids = Array.from({ length: 11 }, (_, i) => i + 1);
    expect(() =>
      parseCreateOrderInput(
        { buyerName: 'Ana', numberIds: ids },
        { maxCount: 10 },
      ),
    ).toThrow(/Máximo de 10/);
  });

  it('limpa caracteres de controle e corta nomes enormes', () => {
    const out = parseCreateOrderInput({
      buyerName: 'Ana\u0000\n  Maria' + 'x'.repeat(500),
      numberIds: [1],
    });
    expect(out.buyerName.startsWith('Ana Maria')).toBe(true);
    expect(out.buyerName.length).toBe(80);
  });
});

describe('pedido por quantidade (a API sorteia os números)', () => {
  it('aceita só a quantidade, sem números', () => {
    expect(parseCreateOrderInput({ buyerName: 'Ana', quantity: 3 })).toEqual({
      buyerName: 'Ana',
      quantity: 3,
    });
  });

  it('recusa quantidade inválida, acima do limite ou maior que a gravata', () => {
    for (const quantity of [0, -1, 1.5, '3', NaN]) {
      expect(() =>
        parseCreateOrderInput({ buyerName: 'Ana', quantity }),
      ).toThrow(/Quantidade inválida/);
    }
    expect(() =>
      parseCreateOrderInput(
        { buyerName: 'Ana', quantity: 11 },
        { maxCount: 10 },
      ),
    ).toThrow(/Máximo de 10/);
    expect(() =>
      parseCreateOrderInput(
        { buyerName: 'Ana', quantity: 60 },
        { maxNumberId: 50 },
      ),
    ).toThrow(/maior que a gravata/);
  });

  it('não aceita quantidade e números juntos', () => {
    expect(() =>
      parseCreateOrderInput({
        buyerName: 'Ana',
        quantity: 2,
        numberIds: [1, 2],
      }),
    ).toThrow(/não os dois/);
  });

  it('continua exigindo o nome', () => {
    expect(() =>
      parseCreateOrderInput({ buyerName: ' ', quantity: 1 }),
    ).toThrow(/nome/i);
  });
});

describe('reservationExpiresAt', () => {
  it(`is ${RESERVATION_MINUTES} minutes after now`, () => {
    const now = new Date('2026-07-13T12:00:00.000Z');
    expect(reservationExpiresAt(now).toISOString()).toBe(
      '2026-07-13T12:15:00.000Z',
    );
  });
});
