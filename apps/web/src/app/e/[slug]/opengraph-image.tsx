import { fetchPublicEvent } from '@/lib/api';
import { formatBRL } from '@/lib/money';
import { cartao, tamanhoCartao } from '../../_og/cartao';

// Prévia do link que os noivos mandam no grupo da família: o nome do casal em destaque.
export const alt = 'Gravata do noivo no Corta-Gravata';
export const size = tamanhoCartao;
export const contentType = 'image/png';

export default async function Imagem({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const festa = await fetchPublicEvent(slug);
    return cartao({
      sobretitulo: 'Corta-Gravata',
      titulo: festa.coupleNames,
      apoio: `Cada pedaço da gravata custa ${formatBRL(festa.ticketPriceCents)} e vira um número no sorteio da festa.`,
    });
  } catch {
    return cartao({
      sobretitulo: 'Para casamentos',
      titulo: 'Corta-Gravata',
      apoio: 'Cada pedaço da gravata do noivo vira um número no sorteio, pago no PIX.',
    });
  }
}
