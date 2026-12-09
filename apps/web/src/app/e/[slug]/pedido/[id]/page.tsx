import Link from 'next/link';
import { PedidoConvidado } from '@/app/_festa/PedidoConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';
import { fetchPublicEvent } from '@/lib/api';

type Props = {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

export const metadata = { title: 'Seu pedido', robots: { index: false, follow: false }, referrer: 'no-referrer' };

// Pedido do convidado dentro da festa (guia/telas/pedido.md).
// O segmento [id] recebe o token aleatório do pedido (sem ordem numérica).
// Links antigos com ID numérico só são aceitos quando acompanhados de ?t=<token>.
export default async function PedidoDaFesta({ params, searchParams }: Props) {
  const { slug, id } = await params;
  const { t } = await searchParams;
  const tokenQuery = Array.isArray(t) ? t[0] : t;

  const ehIdNumerico = /^\d+$/.test(id);
  const orderId = ehIdNumerico ? Number(id) : undefined;
  const ehTokenDireto = !ehIdNumerico && /^[A-Za-z0-9_-]{16,128}$/.test(id);
  const valido = ehTokenDireto || (ehIdNumerico && Number.isInteger(orderId) && (orderId ?? 0) >= 1 && !!tokenQuery);

  if (!valido) {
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

  return ehTokenDireto ? (
    <PedidoConvidado orderToken={id} slug={slug} backHref={`/e/${slug}`} coupleNames={coupleNames} />
  ) : (
    <PedidoConvidado orderId={orderId} slug={slug} token={tokenQuery} backHref={`/e/${slug}`} coupleNames={coupleNames} />
  );
}
