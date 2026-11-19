/*
 * Conta do simulador da landing. Taxa de 4,9% por número pago, arredondada ao
 * centavo com Math.round, como o servidor faz em cada pedido
 * (apps/api/src/orders/orders.service.ts). Cada número é tratado como um
 * pedido, então o total é uma estimativa: pedidos com vários números podem
 * diferir em alguns centavos.
 */

export const CARTELA_MAXIMA = 2000;
export const TAXA = 0.049;

export type Simulacao = {
  vendidos: number;
  limitado: boolean;
  brutoCentavos: number;
  taxaCentavos: number;
  liquidoCentavos: number;
  liquidoPorNumeroCentavos: number;
};

const inteiroPositivo = (v: number) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function simular(entrada: { convidados: number; cotaReais: number; porConvidado: number }): Simulacao {
  const convidados = inteiroPositivo(entrada.convidados);
  const porConvidado = inteiroPositivo(entrada.porConvidado);
  const cotaCentavos = inteiroPositivo(entrada.cotaReais) * 100;

  const pedidos = convidados * porConvidado;
  const vendidos = Math.min(pedidos, CARTELA_MAXIMA);
  const taxaPorNumero = Math.round(cotaCentavos * TAXA);

  return {
    vendidos,
    limitado: pedidos > CARTELA_MAXIMA,
    brutoCentavos: vendidos * cotaCentavos,
    taxaCentavos: vendidos * taxaPorNumero,
    liquidoCentavos: vendidos * (cotaCentavos - taxaPorNumero),
    liquidoPorNumeroCentavos: cotaCentavos - taxaPorNumero,
  };
}
