'use client';

import { useState } from 'react';
import { formatBRL } from '@/lib/money';
import { useInterpolado } from './useInterpolado';

const TOTAL_NUMEROS = 2000;
const COTA_CENTAVOS = 2000;
const CONVIDADOS = ['Tia Beatriz', 'Primo Felipe', 'Madrinha Júlia', 'Seu Antônio', 'Irmão Matheus', 'Carol da faculdade'];

type Linha = { id: number; nome: string; cotas: number };

const INICIAL: Linha[] = [
  { id: 3, nome: 'Tio Carlos', cotas: 4 },
  { id: 2, nome: 'Padrinho Lucas', cotas: 2 },
  { id: 1, nome: 'Mariana e Gabriel', cotas: 3 },
];

/** Silhueta da gravata do telão: a parte vendida some de baixo para cima. */
function GravataDoTelao({ vendidos }: { vendidos: number }) {
  const resta = 1 - vendidos / TOTAL_NUMEROS;
  const alturaLamina = 300;
  return (
    <svg viewBox="0 0 120 360" className="h-full w-auto" aria-hidden="true">
      <defs>
        <clipPath id="telao-resta">
          <rect
            x="0"
            y="0"
            width="120"
            height={52 + alturaLamina * resta}
            style={{ transition: 'height 400ms var(--ease-saida)' }}
          />
        </clipPath>
      </defs>
      <path
        d="M40 8 H80 L76 52 L94 300 L60 352 L26 300 L44 52 Z"
        fill="none"
        stroke="var(--color-champanhe)"
        strokeOpacity="0.35"
        strokeDasharray="4 5"
      />
      <path
        d="M40 8 H80 L76 52 L94 300 L60 352 L26 300 L44 52 Z"
        fill="var(--color-cobalto)"
        clipPath="url(#telao-resta)"
      />
      <path d="M38 6 H82 L78 52 H42 Z" fill="var(--color-champanhe)" opacity="0.9" />
    </svg>
  );
}

export function Telao() {
  const [vendidos, setVendidos] = useState(1240);
  const [linhas, setLinhas] = useState<Linha[]>(INICIAL);
  const total = useInterpolado(vendidos * COTA_CENTAVOS);

  const simular = () => {
    const cotas = 1 + Math.floor(Math.random() * 4);
    const nome = CONVIDADOS[Math.floor(Math.random() * CONVIDADOS.length)];
    setVendidos((v) => Math.min(TOTAL_NUMEROS, v + cotas));
    setLinhas((atual) => [{ id: Date.now(), nome, cotas }, ...atual].slice(0, 3));
  };

  return (
    <section
      id="telao"
      aria-labelledby="telao-titulo"
      className="campo-noite bg-noite text-papel py-section px-6 sm:px-12"
    >
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-4">
          <h2 id="telao-titulo" className="titulo text-title max-w-header">
            No telão, a gravata encolhe a cada PIX.
          </h2>
          <p className="mt-6 max-w-content-narrow text-papel/75">
            Abra o link do telão no notebook ligado ao projetor do salão. Cada número pago entra na
            hora, e na hora do brinde o sorteio acontece ali, com contagem regressiva.
          </p>
          <button type="button" onClick={simular} className="botao botao-champanhe mt-8">
            Simular um PIX
          </button>
        </div>

        <div className="lg:col-span-8">
          <div className="w-full border border-champanhe/25 bg-noite-2 p-6 sm:aspect-[16/10] sm:p-10">
            <div className="grid h-full grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_auto] gap-x-5 gap-y-6 sm:grid-rows-[1fr_auto] sm:gap-x-10">
              <div className="h-40 py-1 sm:row-span-2 sm:h-full sm:py-2">
                <GravataDoTelao vendidos={vendidos} />
              </div>
              <div className="self-center sm:self-start">
                <p className="rotulo text-champanhe">Arrecadado na festa</p>
                <p className="titulo numeral mt-2 text-heading sm:text-display" aria-live="polite">
                  {formatBRL(Math.round(total / 100) * 100)}
                </p>
                <p className="numeral mt-3 text-caption text-papel/70">
                  {vendidos.toLocaleString('pt-BR')} de {TOTAL_NUMEROS.toLocaleString('pt-BR')} números
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 sm:col-start-2">
                <ul className="divide-y divide-papel/10 border-t border-papel/10" aria-label="Últimos PIX">
                  {linhas.map((l, i) => (
                    <li
                      key={l.id}
                      className={`flex items-baseline justify-between gap-4 py-2 text-caption sm:text-base ${
                        i === 0 && l.id > 3 ? 'linha-nova' : ''
                      }`}
                    >
                      <span className="truncate">{l.nome}</span>
                      <span className="numeral shrink-0 text-champanhe">
                        {l.cotas} {l.cotas === 1 ? 'número' : 'números'} · {formatBRL(l.cotas * COTA_CENTAVOS)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <p className="mt-3 text-caption text-papel/60">Simulação com cota de R$ 20 e cartela de 2.000 números.</p>
        </div>
      </div>
    </section>
  );
}
