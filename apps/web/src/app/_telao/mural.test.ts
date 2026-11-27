import { describe, expect, it } from 'vitest';
import { SEM_REPETIR_MS, abrir, interromper, proxima, puxarDoMural, receber, remover, terminar } from './mural';

describe('mural do telão', () => {
  it('o que já estava aprovado quando o telão abriu não entra como novidade', () => {
    const m = receber(abrir([3, 2, 1]), [3, 2, 1]);
    expect(m.fila).toEqual([]);
  });

  it('fotos novas entram na ordem em que foram aprovadas', () => {
    const m = receber(abrir([1]), [5, 4, 1]);
    expect(m.fila).toEqual([4, 5]);
  });

  it('não duplica a foto que já está na fila ou na tela', () => {
    let m = receber(abrir([]), [2, 1]);
    m = proxima(m, 0);
    m = receber(m, [3, 2, 1]);
    expect(m.atual?.id).toBe(1);
    expect(m.fila).toEqual([2, 3]);
  });

  it('mostra uma por vez e guarda quando apareceu', () => {
    let m = receber(abrir([]), [2, 1]);
    m = proxima(m, 1000);
    expect(m.atual).toEqual({ id: 1, desde: 1000 });
    expect(proxima(m, 2000).atual?.id).toBe(1);
    m = terminar(m, 9000);
    expect(m.vistas[1]).toBe(9000);
    expect(proxima(m, 9000).atual?.id).toBe(2);
  });

  it('venda logo no começo da foto devolve a foto para o começo da fila', () => {
    let m = proxima(receber(abrir([]), [2, 1]), 0);
    m = interromper(m, 1000);
    expect(m.atual).toBeNull();
    expect(m.fila).toEqual([1, 2]);
  });

  it('venda depois que a foto já apareceu conta como vista', () => {
    let m = proxima(receber(abrir([]), [1]), 0);
    m = interromper(m, 5000);
    expect(m.fila).toEqual([]);
    expect(m.vistas[1]).toBe(5000);
  });

  it('foto tirada pelo padrinho sai da tela e da fila', () => {
    let m = proxima(receber(abrir([]), [2, 1]), 0);
    m = remover(remover(m, 1), 2);
    expect(m.atual).toBeNull();
    expect(m.fila).toEqual([]);
  });

  it('mural: com o telão parado, puxa uma antiga que não apareceu há 10 min', () => {
    let m = abrir([1, 2]);
    m = { ...m, vistas: { 1: 0 } };
    expect(puxarDoMural(m, [1, 2], 1000, () => 0).atual?.id).toBe(2);
    m = { ...m, vistas: { 1: 0, 2: 0 } };
    expect(puxarDoMural(m, [1, 2], 1000).atual).toBeNull();
    expect(puxarDoMural(m, [1, 2], SEM_REPETIR_MS, () => 0.9).atual?.id).toBe(2);
  });

  it('mural não passa na frente de foto nova', () => {
    const m = receber(abrir([1]), [2, 1]);
    expect(puxarDoMural(m, [1, 2], 0)).toBe(m);
  });
});
