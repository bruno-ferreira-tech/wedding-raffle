'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Scissors } from 'lucide-react';
import { formatBRL } from '@/lib/money';
import { GravataBrinquedo, PEDACOS, type GravataHandle, type Tema } from './GravataBrinquedo';

const COTA_CENTAVOS = 2000;

type Estouro = { id: number; x: number; y: number };

// Os mesmos temas que o casal escolhe ao configurar a festa
const TEMAS: { id: Tema; nome: string }[] = [
  { id: 'esmeralda', nome: 'esmeralda' },
  { id: 'champanhe', nome: 'champanhe' },
  { id: 'rose', nome: 'rosé' },
  { id: 'prata', nome: 'prata' },
];

function Selo() {
  return (
    <div className="heroi-selo" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="58" fill="none" stroke="var(--heroi-acento)" strokeWidth="1" />
        <circle cx="60" cy="60" r="32" fill="none" stroke="var(--heroi-acento)" strokeWidth="0.5" strokeOpacity="0.6" />
        <g className="heroi-selo-anel">
          <path id="heroi-selo-trilho" d="M60 60 m-43 0 a43 43 0 1 1 86 0 a43 43 0 1 1 -86 0" fill="none" />
          <text fill="var(--heroi-acento)" fontSize="7.5" fontWeight="600" letterSpacing="2.3">
            <textPath href="#heroi-selo-trilho">PAGO NO PIX · DIRETO PARA OS NOIVOS ·</textPath>
          </text>
        </g>
        <text
          x="60"
          y="67"
          textAnchor="middle"
          fill="var(--color-papel)"
          fontSize="21"
          fontStyle="italic"
          style={{ fontFamily: 'var(--font-convite)' }}
        >
          100%
        </text>
      </svg>
    </div>
  );
}

export function HeroiGravata() {
  const gravata = useRef<GravataHandle>(null);
  const [cortados, setCortados] = useState(0);
  const [estouros, setEstouros] = useState<Estouro[]>([]);
  const [tema, setTema] = useState<Tema>('esmeralda');
  const acabou = cortados >= PEDACOS;

  const aoCortar = (_numero: number, x?: number, y?: number) => {
    setCortados((c) => c + 1);
    if (x === undefined || y === undefined) return;
    const id = Date.now() + Math.random();
    setEstouros((atual) => [...atual, { id, x, y }]);
    window.setTimeout(() => setEstouros((atual) => atual.filter((e) => e.id !== id)), 1200);
  };

  return (
    <section aria-labelledby="heroi-titulo" className="heroi-festa" data-tema={tema}>
      <div className="heroi-texto">
        <p className="heroi-chamada">
          <span className="heroi-fio" aria-hidden="true" />Rifa de casamento
        </p>
        <h1 id="heroi-titulo" className="titulo-chique">
          <span>Corta a</span> <span>gravata</span>{' '}
          <span className="titulo-chique-destaque">no PIX.</span>
        </h1>
        <p className="heroi-apoio">
          Os convidados escolhem o número no celular e pagam no PIX. O dinheiro cai na conta dos
          noivos.
        </p>
        <Selo />
      </div>

      <GravataBrinquedo
        ref={gravata}
        onCorte={aoCortar}
        onCostura={() => setCortados(0)}
        tema={tema}
        className="heroi-cena"
      />

      {/* Clarão discreto a cada corte */}
      {cortados > 0 ? <span key={cortados} className="heroi-pulso" aria-hidden="true" /> : null}

      <div className="heroi-tecidos" role="group" aria-label="Tecido da gravata">
        {TEMAS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="heroi-tecido"
            data-tecido={t.id}
            aria-pressed={tema === t.id}
            aria-label={`Tecido ${t.nome}`}
            onClick={() => setTema(t.id)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>

      {estouros.map((e) => (
        <span key={e.id} className="heroi-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
          + {formatBRL(COTA_CENTAVOS)}
        </span>
      ))}

      <div className="heroi-base">
        <div className="heroi-placar">
          <p className="numeral" aria-live="polite">
            {cortados === 0
              ? 'Arraste ou toque na gravata'
              : `${cortados} ${cortados === 1 ? 'pedaço' : 'pedaços'} · ${formatBRL(cortados * COTA_CENTAVOS)}`}
          </p>
          <button
            type="button"
            className="heroi-tesoura"
            aria-label={acabou ? 'Costurar de novo' : 'Cortar um pedaço'}
            onClick={() => (acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
          >
            {acabou ? (
              <RotateCcw className="size-5" aria-hidden="true" />
            ) : (
              <Scissors className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="heroi-acoes">
          <Link href="/cadastro" className="pilula pilula-escura">
            Criar a rifa do casamento
            <span className="pilula-seta" aria-hidden="true">
              <ArrowUpRight className="size-5" />
            </span>
          </Link>
          <Link href="/e/demo" className="heroi-link">
            Ver uma festa de exemplo
          </Link>
        </div>
      </div>
    </section>
  );
}
