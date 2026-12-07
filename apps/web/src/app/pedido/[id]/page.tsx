import Link from 'next/link';
import { PedidoConvidado } from '@/app/_festa/PedidoConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

type Props = {
  params: Promise<{ id: string }>;
};

export const metadata = { title: 'Seu pedido', robots: { index: false, follow: false } };

// Pedido sem a festa no endereço (links antigos). Mesmo visual da rota /e/[slug]/pedido/[id].
export default async function PedidoPage({ params }: Props) {
  const { id } = await params;
  const orderId = Number(id);

  if (!Number.isInteger(orderId) || orderId < 1) {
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

  return <PedidoConvidado orderId={orderId} backHref="/" />;
}
