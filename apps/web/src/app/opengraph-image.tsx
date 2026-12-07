import { cartao, tamanhoCartao } from './_og/cartao';

export const alt = 'Corta-Gravata: a gravata do noivo no PIX';
export const size = tamanhoCartao;
export const contentType = 'image/png';

export default function Imagem() {
  return cartao({
    sobretitulo: 'Para casamentos',
    titulo: 'Corta-Gravata',
    apoio: 'Cada pedaço da gravata do noivo vira um número no sorteio, pago no PIX.',
  });
}
