import Link from 'next/link';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

// 404 no mesmo bloco de estado da festa não encontrada (e/[slug]/page.tsx): fundo noite, Bodoni.
export const metadata = { title: 'Página não encontrada', robots: { index: false, follow: false } };

export default function NaoEncontrada() {
  return (
    <div className={acesso.pagina}>
      <main className={estilo.coluna} style={{ flex: 1, display: 'grid', alignContent: 'center' }}>
        <section className={estilo.estado}>
          <h1 className={estilo.estadoTitulo}>Esse pedaço da gravata não está aqui.</h1>
          <p className={acesso.apoio}>O link pode ter mudado ou ter sido copiado pela metade. Confira o endereço ou volte ao início.</p>
          <Link href="/" className={acesso.botao}>
            Ir para o início
          </Link>
        </section>
      </main>
    </div>
  );
}
