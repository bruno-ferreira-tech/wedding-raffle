import { TelaoFesta } from '@/app/_telao/TelaoFesta';
import estilo from '@/app/_telao/telao.module.css';
import { fetchPublicEvent } from '@/lib/api';

type Props = {
  params: Promise<{ slug: string }>;
};

export const metadata = { title: 'Telão', robots: { index: false, follow: false } };

// Telão da festa, aberto no notebook ligado ao projetor (guia/telas/telao.md).
export default async function TelaoDaFesta({ params }: Props) {
  const { slug } = await params;
  try {
    const event = await fetchPublicEvent(slug);
    return <TelaoFesta event={event} />;
  } catch {
    return (
      <div className={estilo.telao}>
        <section className={estilo.cenaCentro}>
          <h1 className={estilo.frase}>Não achamos essa festa.</h1>
          <p className={estilo.apoio}>Confiram o link do telão no painel dos noivos.</p>
        </section>
      </div>
    );
  }
}
