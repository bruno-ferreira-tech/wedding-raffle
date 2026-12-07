'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import acesso from '@/app/_acesso/acesso.module.css';
import estilo from '@/app/_festa/festa.module.css';

// Erro de render em qualquer tela: mesmo bloco de estado da festa, com "Tentar de novo".
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={acesso.pagina}>
      <main className={estilo.coluna} style={{ flex: 1, display: 'grid', alignContent: 'center' }}>
        <section className={estilo.estado} role="alert">
          <h1 className={estilo.estadoTitulo}>Algo saiu do lugar.</h1>
          <p className={acesso.apoio}>A tela não carregou direito. Vale tentar de novo em alguns segundos.</p>
          <button type="button" className={acesso.botao} onClick={reset}>
            Tentar de novo
          </button>
          <Link href="/" className={acesso.apoio}>
            Ir para o início
          </Link>
        </section>
      </main>
    </div>
  );
}
