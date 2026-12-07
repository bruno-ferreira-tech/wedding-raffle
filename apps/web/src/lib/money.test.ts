import { describe, expect, it } from 'vitest';
import { formatReais, parseBRLToCents } from './money';

describe('parseBRLToCents', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234,5', 123450],
    ['50', 5000],
    ['R$ 50,00', 5000],
    ['1.234', 123400],
    ['12.345.678,90', 1234567890],
    ['12.5', 1250],
    ['0,01', 1],
    ['', 0],
    ['abc', 0],
    ['1,2,3', 0],
  ])('%s vira %i centavos', (texto, esperado) => {
    expect(parseBRLToCents(texto)).toBe(esperado);
  });
});

describe('formatReais', () => {
  it('formata sem símbolo, com milhar e duas casas', () => {
    expect(formatReais(123456)).toBe('1.234,56');
    expect(formatReais(5000)).toBe('50,00');
  });
});
