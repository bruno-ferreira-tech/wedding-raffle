import { describe, expect, it } from 'vitest';
import { AVISO_MS, AVISO_PRESSA_MS, AVISO_REI_MS, CORTE_GRANDE_MS, cortesNovos, duracaoAviso, enfileirar } from './fila';

const c = (chave: string) => ({ chave });

describe('fila de cortes do telão', () => {
  it('devolve todos os cortes novos, do mais antigo para o mais novo', () => {
    const lista = [c('c'), c('b'), c('a'), c('velho')];
    expect(cortesNovos(lista, new Set(['velho'])).map((x) => x.chave)).toEqual(['a', 'b', 'c']);
  });

  it('não devolve nada quando tudo já foi visto', () => {
    expect(cortesNovos([c('a')], new Set(['a']))).toEqual([]);
  });

  it('enfileirar não repete quem já espera', () => {
    expect(enfileirar([c('a')], [c('a'), c('b')]).map((x) => x.chave)).toEqual(['a', 'b']);
  });

  it('o rei do PIX tem o tempo cheio e os outros encurtam com a fila grande', () => {
    expect(duracaoAviso({ chave: 'x', rei: true }, 10, true)).toBe(AVISO_REI_MS);
    expect(duracaoAviso({ chave: 'x' }, 0, true)).toBe(AVISO_MS);
    expect(duracaoAviso({ chave: 'x' }, 5, true)).toBe(AVISO_PRESSA_MS);
    expect(duracaoAviso({ chave: 'x' }, 0, false)).toBe(CORTE_GRANDE_MS);
    expect(duracaoAviso({ chave: 'x' }, 5, false)).toBe(AVISO_MS);
  });
});
