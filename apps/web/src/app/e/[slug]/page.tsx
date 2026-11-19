import Link from 'next/link';
import { fetchPublicEvent } from '@/lib/api';
import { FestaConvidado } from '@/app/_festa/FestaConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

type Props = {
  params: Promise<{ slug: string }>;
};

// Página da festa do convidado: abre pelo QR Code da mesa (guia/telas/festa.md).
export default async function PaginaDaFesta({ params }: Props) {
  const { slug } = await params;

  let event;
  try {
    event = await fetchPublicEvent(slug);
  } catch {
    return (
      <div className={acesso.pagina}>
        <main className={estilo.coluna}>
          <section className={estilo.estado}>
            <h1 className={estilo.estadoTitulo}>Não achamos essa festa.</h1>
            <p className={acesso.apoio}>Confiram o link ou o QR Code da mesa e tentem de novo.</p>
            <Link href="/" className={acesso.botao}>
              Ir para o início
            </Link>
          </section>
        </main>
      </div>
    );
  }
  return <FestaConvidado event={event} />;
}
