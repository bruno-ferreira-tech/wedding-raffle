'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HeroiGravata } from './HeroiGravata';
import { Telao } from './Telao';
import { Simulador } from './Simulador';
import { Duvidas } from './Duvidas';

function Cabecalho() {
  return (
    <header className="absolute inset-x-0 top-0 z-30 px-6 text-papel sm:px-12">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
        <Link
          href="/"
          className="titulo inline-flex min-h-11 items-center text-heading"
          aria-label="Corta-Gravata, página inicial"
        >
          corta-gravata
        </Link>
        <nav aria-label="Conta" className="flex items-center gap-6">
          <Link href="/login" className="link inline-flex min-h-11 items-center font-medium">
            Entrar
          </Link>
        </nav>
      </div>
    </header>
  );
}

function Fechamento() {
  return (
    <footer className="overflow-hidden border-t border-linha">
      <div className="px-6 pt-section sm:px-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="titulo text-title max-w-header">
            A gravata do noivo sai inteira da festa. A lua de mel, paga.
          </h2>
          <Link href="/cadastro" className="botao botao-cheio self-start lg:self-auto">
            Criar a rifa do casamento
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="mx-auto mt-16 flex max-w-6xl flex-wrap justify-between gap-4 text-caption text-tinta-2">
          <span>© {new Date().getFullYear()} Corta-Gravata</span>
          <span>Pagamentos por PIX · taxa de 4,9% por número pago</span>
        </div>
      </div>
      <p
        aria-hidden="true"
        className="titulo mt-8 translate-y-[18%] whitespace-nowrap text-center text-marca text-cobalto"
      >
        corta-gravata
      </p>
    </footer>
  );
}

export function Landing({ className }: { className?: string }) {
  return (
    <div className={`landing relative min-h-dvh overflow-x-hidden ${className ?? ''}`}>
      <Cabecalho />
      <main>
        <HeroiGravata />
        <Telao />
        <Simulador />
        <Duvidas />
      </main>
      <Fechamento />
    </div>
  );
}
