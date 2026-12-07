'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { logoutCouple } from '@/lib/api';
import { SimboloFaixas } from '../_landing/AberturaMesa';
import acesso from '../_acesso/acesso.module.css';
import estilo from './painel.module.css';

type Aba = 'geral' | 'festa' | 'desafios' | 'sorteio';

const ABAS: { id: Aba; nome: string; href: string }[] = [
  { id: 'geral', nome: 'Visão geral', href: '/dashboard' },
  { id: 'festa', nome: 'A festa', href: '/dashboard/configurar' },
  { id: 'desafios', nome: 'Desafios', href: '/dashboard/desafios' },
  { id: 'sorteio', nome: 'Sorteio', href: '/dashboard/sorteio' },
];

/** Barra comum das páginas do painel; no celular a navegação vai para baixo. */
export function BarraPainel({ atual }: { atual: Aba }) {
  const router = useRouter();

  async function sair() {
    try {
      await logoutCouple();
    } finally {
      router.push('/');
    }
  }

  return (
    <header className={acesso.barra}>
      <Link href="/" className={acesso.marca} aria-label="Corta-Gravata, página inicial">
        <SimboloFaixas className={acesso.simbolo} />
        <span>Corta-Gravata</span>
      </Link>
      <nav className={estilo.nav} aria-label="Painel">
        {ABAS.map((a) => (
          <Link key={a.id} href={a.href} aria-current={a.id === atual ? 'page' : undefined}>
            {a.nome}
          </Link>
        ))}
        <button type="button" onClick={sair}>
          Sair
        </button>
      </nav>
    </header>
  );
}
