import { describe, expect, it } from 'vitest';
import type { NumberBoardCell } from '@/lib/api';
import { faixas, perdidos, sortearPedacos, trocarPedaco, vizinhosLivres } from './escolha';

const cel = (id: number, status: NumberBoardCell['status'] = 'disponivel'): NumberBoardCell => ({ id, status });
const gravata = (total: number, vendidos: number[] = []) =>
  Array.from({ length: total }, (_, i) => cel(i + 1, vendidos.includes(i + 1) ? 'pago' : 'disponivel'));

describe('sortearPedacos', () => {
  it('sorteia só entre livres e fora dos já escolhidos', () => {
    const celulas = gravata(10, [1, 2, 3]);
    const r = sortearPedacos(celulas, 3, [4], () => 0);
    expect(r).toHaveLength(3);
    for (const id of r) {
      expect([1, 2, 3, 4]).not.toContain(id);
    }
    expect(r).toEqual([...r].sort((a, b) => a - b));
  });

  it('não passa do que existe livre', () => {
    expect(sortearPedacos(gravata(5, [1, 2, 3]), 10)).toEqual([4, 5]);
    expect(sortearPedacos(gravata(3, [1, 2, 3]), 2)).toEqual([]);
  });
});

describe('trocarPedaco', () => {
  it('troca um escolhido por outro livre', () => {
    const r = trocarPedaco(gravata(5), [1, 2], 2, () => 0);
    expect(r).not.toBeNull();
    expect(r).toContain(1);
    expect(r).not.toContain(2);
    expect(r).toHaveLength(2);
  });

  it('devolve null quando não há livre para trocar', () => {
    expect(trocarPedaco(gravata(2), [1, 2], 2)).toBeNull();
  });
});

describe('faixas', () => {
  it('agrupa de 100 em 100 com a contagem de livres', () => {
    const f = faixas(gravata(250, [1, 150, 151]));
    expect(f).toEqual([
      { inicio: 1, fim: 100, livres: 99 },
      { inicio: 101, fim: 200, livres: 98 },
      { inicio: 201, fim: 250, livres: 50 },
    ]);
  });
});

describe('vizinhosLivres', () => {
  it('acha os livres mais perto de um pedaço já vendido', () => {
    expect(vizinhosLivres(gravata(20, [10, 11, 9]), 10)).toEqual([8, 12]);
  });
});

describe('perdidos', () => {
  it('aponta escolhidos que alguém comprou antes', () => {
    expect(perdidos(gravata(5, [3]), [2, 3])).toEqual([3]);
  });
});
