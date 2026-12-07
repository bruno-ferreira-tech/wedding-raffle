import { describe, expect, it } from 'vitest';
import { simular, CARTELA_MAXIMA } from './simulacao';

describe('simular', () => {
  it('multiplica convidados por números de cada um para achar os números vendidos', () => {
    const r = simular({ convidados: 150, cotaReais: 20, porConvidado: 2 });
    expect(r.vendidos).toBe(300);
    expect(r.brutoCentavos).toBe(600000);
  });

  it('cobra 4,9% por número, arredondado ao centavo em cada número', () => {
    // R$ 50,00 por número: 245 centavos de taxa em cada um
    const r = simular({ convidados: 200, cotaReais: 50, porConvidado: 3 });
    expect(r.taxaCentavos).toBe(600 * 245);
    expect(r.liquidoCentavos).toBe(3000000 - 600 * 245);
    expect(r.liquidoPorNumeroCentavos).toBe(5000 - 245);
  });

  // O servidor arredonda com Math.round por pedido (apps/api/src/orders/orders.service.ts:546);
  // aqui cada número conta como um pedido, então o resultado é uma estimativa
  it('arredonda meio centavo para cima, como o servidor faz em cada pedido', () => {
    // R$ 15,00 dá 73,5 centavos de taxa: vira 74
    const r = simular({ convidados: 1, cotaReais: 15, porConvidado: 1 });
    expect(r.taxaCentavos).toBe(74);
    expect(r.liquidoPorNumeroCentavos).toBe(1426);
  });

  it('para no tamanho máximo da cartela e avisa que limitou', () => {
    const r = simular({ convidados: 500, cotaReais: 20, porConvidado: 5 });
    expect(r.vendidos).toBe(CARTELA_MAXIMA);
    expect(r.limitado).toBe(true);
    expect(r.brutoCentavos).toBe(CARTELA_MAXIMA * 2000);
  });

  it('não marca como limitado quando cabe na cartela', () => {
    expect(simular({ convidados: 400, cotaReais: 20, porConvidado: 5 }).limitado).toBe(false);
  });

  it('trata entradas negativas ou quebradas como zero ou inteiro', () => {
    const r = simular({ convidados: -10, cotaReais: 20.7, porConvidado: 2.9 });
    expect(r.vendidos).toBe(0);
    expect(r.liquidoCentavos).toBe(0);
    expect(simular({ convidados: 10, cotaReais: 20.7, porConvidado: 2.9 }).vendidos).toBe(20);
  });
});
