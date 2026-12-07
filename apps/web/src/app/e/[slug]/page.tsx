import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { fetchPublicEvent } from '@/lib/api';
import { FestaConvidado } from '@/app/_festa/FestaConvidado';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

type Props = {
  params: Promise<{ slug: string }>;
};

// Uma só busca por requisição, compartilhada entre o título e a página.
const buscarFesta = cache((slug: string) => fetchPublicEvent(slug));

// É este o link que circula no WhatsApp: a aba e a prévia levam o nome do casal.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const event = await buscarFesta(slug);
    const titulo = `Gravata de ${event.coupleNames}`;
    const descricao = `Cada pedaço da gravata de ${event.coupleNames} vira um número no sorteio, pago no PIX. O resultado passa no telão da festa.`;
    return {
      title: titulo,
      description: descricao,
      // A imagem vem do opengraph-image.tsx ao lado; aqui só o texto da prévia.
      openGraph: { type: 'website', locale: 'pt_BR', siteName: 'Corta-Gravata', title: titulo, description: descricao },
    };
  } catch {
    return { title: 'Festa não encontrada', robots: { index: false, follow: false } };
  }
}

// Página da festa do convidado: abre pelo QR Code da mesa (guia/telas/festa.md).
export default async function PaginaDaFesta({ params }: Props) {
  const { slug } = await params;

  let event;
  try {
    event = await buscarFesta(slug);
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
  return <FestaConvidado event={event} />;
}
