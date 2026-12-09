import Link from 'next/link';
import { PedidoConvidado } from '@/app/_festa/PedidoConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
};

export const metadata = { title: 'Seu pedido', robots: { index: false, follow: false }, referrer: 'no-referrer' };

// Pedido sem a festa no endereço (links antigos). Mesmo visual da rota /e/[slug]/pedido/[id].
export default async function PedidoPage({ params, searchParams }: Props) {
  const { id } = await params;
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
            <Link href="/" className={acesso.botao}>
              Ir para o início
            </Link>
          </section>
        </main>
      </div>
    );
  }

  return ehTokenDireto ? (
    <PedidoConvidado orderToken={id} backHref="/" />
  ) : (
    <PedidoConvidado orderId={orderId} token={tokenQuery} backHref="/" />
  );
}
