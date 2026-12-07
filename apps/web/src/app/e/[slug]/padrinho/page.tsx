import { PadrinhoFesta } from '@/app/_padrinho/PadrinhoFesta';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';
import { fetchPublicEvent } from '@/lib/api';

type Props = {
  params: Promise<{ slug: string }>;
};

export const metadata = { title: 'Padrinhos', robots: { index: false, follow: false } };

// Modo padrinho da festa, com o PIN dos noivos (guia/telas/padrinho.md).
export default async function PadrinhoDaFesta({ params }: Props) {
  const { slug } = await params;
  try {
    const event = await fetchPublicEvent(slug);
    return <PadrinhoFesta event={event} />;
  } catch {
    return (
      <div className={acesso.pagina}>
        <main className={estilo.coluna}>
          <section className={estilo.estado}>
            <h1 className={estilo.estadoTitulo}>Não achamos essa festa.</h1>
            <p className={acesso.apoio}>Peçam aos noivos o link do modo padrinho.</p>
          </section>
        </main>
      </div>
    );
  }
}
