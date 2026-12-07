import {
  EventInputError,
  generatePadrinhoPin,
  parseOptionalUrl,
  parsePin,
  parsePriceCents,
  parsePrizes,
  parseTotalNumbers,
} from './event-input';

describe('event-input', () => {
  it('PIN gerado tem 6 dígitos', () => {
    for (let i = 0; i < 50; i++) {
      expect(generatePadrinhoPin()).toMatch(/^\d{6}$/);
    }
  });

  it('PIN aceita 4 a 8 dígitos', () => {
    expect(parsePin('1234')).toBe('1234');
    expect(parsePin(' 12345678 ')).toBe('12345678');
    expect(() => parsePin('123')).toThrow(EventInputError);
    expect(() => parsePin('12a4')).toThrow(EventInputError);
  });

  it('cartela fica entre 50 e 5000', () => {
    expect(parseTotalNumbers(undefined)).toBe(1000);
    expect(parseTotalNumbers(10)).toBe(50);
    expect(parseTotalNumbers(999_999)).toBe(5000);
    expect(() => parseTotalNumbers(10.5)).toThrow(EventInputError);
  });

  it('preço precisa ser inteiro em centavos e dentro da faixa', () => {
    expect(parsePriceCents(2000)).toBe(2000);
    expect(() => parsePriceCents(50)).toThrow(EventInputError);
    expect(() => parsePriceCents(19.9)).toThrow(EventInputError);
  });

  it('URL da capa só http(s) ou caminho local', () => {
    expect(parseOptionalUrl('https://x.com/a.jpg')).toBe('https://x.com/a.jpg');
    expect(parseOptionalUrl('/capas/a.jpg')).toBe('/capas/a.jpg');
    expect(parseOptionalUrl('')).toBeNull();
    expect(() => parseOptionalUrl('javascript:alert(1)')).toThrow(
      EventInputError,
    );
    expect(() => parseOptionalUrl('//evil.com/x')).toThrow(EventInputError);
  });

  it('prêmios: ignora linhas vazias e reindexa 1..N', () => {
    expect(
      parsePrizes([
        { prizeIndex: 3, label: 'Viagem' },
        { prizeIndex: 1, label: '  Jantar ' },
        { prizeIndex: 2, label: '   ' },
      ]),
    ).toEqual([
      { prizeIndex: 1, label: 'Jantar' },
      { prizeIndex: 2, label: 'Viagem' },
    ]);
    expect(() => parsePrizes('x')).toThrow(EventInputError);
  });
});
