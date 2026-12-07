import Link from 'next/link';
import { PedidoConvidado } from '@/app/_festa/PedidoConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';
import { fetchPublicEvent } from '@/lib/api';

type Props = {
  params: Promise<{ slug: string; id: string }>;
};

export const metadata = { title: 'Seu pedido', robots: { index: false, follow: false } };

// Pedido do convidado dentro da festa (guia/telas/pedido.md).
export default async function PedidoDaFesta({ params }: Props) {
  const { slug, id } = await params;
  const orderId = Number(id);

  if (!Number.isInteger(orderId) || orderId < 1) {
    return (
      <div className={acesso.pagina}>
        <main className={estilo.coluna}>
          <section className={estilo.estado}>
            <h1 className={estilo.estadoTitulo}>Não achamos esse pedido.</h1>
            <Link href={`/e/${slug}`} className={acesso.botao}>
              Voltar à festa
            </Link>
          </section>
        </main>
      </div>
    );
  }

  let coupleNames: string | undefined;
  try {
    coupleNames = (await fetchPublicEvent(slug)).coupleNames;
  } catch {
    // Sem o nome do casal o comprovante mostra a marca
  }

  return <PedidoConvidado orderId={orderId} backHref={`/e/${slug}`} coupleNames={coupleNames} />;
}
