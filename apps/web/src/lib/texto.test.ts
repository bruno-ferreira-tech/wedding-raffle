import { describe, expect, it } from 'vitest';
import { dataHoraBrasilia, pedacos } from './texto';

describe('pedacos', () => {
  it('singular, plural e milhar', () => {
    expect(pedacos(1)).toBe('1 pedaço');
    expect(pedacos(3)).toBe('3 pedaços');
    expect(pedacos(1200)).toBe('1.200 pedaços');
  });
});

describe('dataHoraBrasilia', () => {
  it('mostra o horário de Brasília mesmo vindo em UTC', () => {
    // 02:30 UTC de 7/12 é 23:30 de 6/12 em Brasília
    expect(dataHoraBrasilia('2026-12-07T02:30:00Z')).toMatch(/6 de dez\.? de 2026.*23:30/);
  });
});
