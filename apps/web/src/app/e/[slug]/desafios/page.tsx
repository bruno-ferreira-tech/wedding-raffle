import Link from 'next/link';
import { DesafiosConvidado } from '@/app/_festa/DesafiosConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';
import { fetchPublicEvent } from '@/lib/api';

type Props = {
  params: Promise<{ slug: string }>;
};

export const metadata = { title: 'Desafios' };

// Desafios da festa: o convidado tira a foto, o padrinho aprova e ela vai ao telão (guia/telas/desafios.md).
export default async function DesafiosDaFesta({ params }: Props) {
  const { slug } = await params;
  try {
    const event = await fetchPublicEvent(slug);
    return <DesafiosConvidado event={event} />;
  } catch {
    return (
      <div className={acesso.pagina}>
        <main className={estilo.coluna}>
          <section className={estilo.estado}>
            <h1 className={estilo.estadoTitulo}>Não achamos essa festa.</h1>
            <p className={acesso.apoio}>Confira o link ou o QR Code da mesa e tente de novo.</p>
            <Link href="/" className={acesso.botao}>
              Ir para o início
            </Link>
          </section>
        </main>
      </div>
    );
  }
}
