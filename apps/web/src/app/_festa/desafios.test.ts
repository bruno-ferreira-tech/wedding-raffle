import { describe, expect, it } from 'vitest';
import { dimensoesReduzidas, normalizarCodigo, situacaoDoDesafio, totalComBonus } from './desafios';

describe('dimensoesReduzidas', () => {
  it('reduz pelo lado maior e mantém a proporção', () => {
    expect(dimensoesReduzidas(4000, 3000)).toEqual({ largura: 1600, altura: 1200 });
    expect(dimensoesReduzidas(3024, 4032)).toEqual({ largura: 1200, altura: 1600 });
  });

  it('nunca aumenta uma foto pequena', () => {
    expect(dimensoesReduzidas(800, 600)).toEqual({ largura: 800, altura: 600 });
  });
});

describe('situacaoDoDesafio', () => {
  const minhas = [
    { id: 1, token: 'a', challengeId: 10 },
    { id: 2, token: 'b', challengeId: 10 },
    { id: 3, token: 'c', challengeId: 20 },
  ];

  it('sem foto: enviar', () => {
    expect(situacaoDoDesafio(30, minhas, {})).toBe('enviar');
  });

  it('uma aprovada vale mesmo com recusa depois', () => {
    expect(situacaoDoDesafio(10, minhas, { 1: 'aprovada', 2: 'recusada' })).toBe('telao');
  });

  it('a mais recente decide entre análise e recusa', () => {
    expect(situacaoDoDesafio(10, minhas, { 1: 'recusada', 2: 'pendente' })).toBe('analise');
    expect(situacaoDoDesafio(10, minhas, { 1: 'pendente', 2: 'recusada' })).toBe('recusada');
    expect(situacaoDoDesafio(20, minhas, {})).toBe('analise');
  });
});

describe('totalComBonus', () => {
  it('com 2 pedaços ou mais, um sai de graça', () => {
    expect(totalComBonus(3, 2000, true)).toEqual({ gratis: 1, centavos: 4000 });
  });

  it('com 1 pedaço o bônus ainda não vale', () => {
    expect(totalComBonus(1, 2000, true)).toEqual({ gratis: 0, centavos: 2000 });
  });

  it('sem bônus, preço cheio', () => {
    expect(totalComBonus(3, 2000, false)).toEqual({ gratis: 0, centavos: 6000 });
  });
});

describe('normalizarCodigo', () => {
  it('aceita o que o convidado digita', () => {
    expect(normalizarCodigo(' abc-def ')).toBe('ABCDEF');
    expect(normalizarCodigo('abc')).toBeNull();
  });
});
