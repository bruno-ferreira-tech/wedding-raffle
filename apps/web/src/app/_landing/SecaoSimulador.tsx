'use client';

import { useEffect, useId, useState } from 'react';
import { formatBRL } from '@/lib/money';
import { CARTELA_MAXIMA, simular } from './simulacao';
import { useInterpolado } from './useInterpolado';

/*
 * Seção 3 da landing nova: simulador. O casal ajusta três réguas e lê quanto
 * chega na conta. A fita métrica mostra quanto da gravata de 2.000 pedaços a
 * festa ocuparia. Conta em ./simulacao.ts, coberta por testes.
 * Plano em referencia/PLANO-LANDING.md.
 */

type ReguaProps = {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  exibir: (v: number) => string;
  mudar: (v: number) => void;
};

function Regua({ rotulo, valor, min, max, passo, exibir, mudar }: ReguaProps) {
  const id = useId();
  const progresso = ((valor - min) / (max - min)) * 100;
  return (
    <div className="cg-sim-regua">
      <div className="cg-sim-regua-topo">
        <label htmlFor={id}>{rotulo}</label>
        <span className="cg-sim-regua-valor" aria-hidden="true">
          {exibir(valor)}
        </span>
      </div>
      {/* Guia slider: controle nativo, valor formatado em aria-valuetext e preenchimento por variável */}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        aria-valuetext={exibir(valor)}
        onChange={(e) => mudar(Number(e.target.value))}
        style={{ ['--slider-progress' as string]: `${progresso}%` }}
      />
    </div>
  );
}

const MARCAS = [0, 500, 1000, 1500, 2000];

export function SecaoSimulador() {
  const [convidados, setConvidados] = useState(150);
  const [cota, setCota] = useState(20);
  const [porConvidado, setPorConvidado] = useState(2);
  const [anuncio, setAnuncio] = useState('');

  const r = simular({ convidados, cotaReais: cota, porConvidado });
  const liquido = useInterpolado(r.liquidoCentavos, 400);
  const ocupacao = r.vendidos / CARTELA_MAXIMA;

  // Um anúncio só, depois que a pessoa para de mexer (guia accessibility, Live Regions)
  useEffect(() => {
    const t = window.setTimeout(() => setAnuncio(`Chega na conta de vocês: ${formatBRL(r.liquidoCentavos)}.`), 700);
    return () => window.clearTimeout(t);
  }, [r.liquidoCentavos]);

  return (
    <section id="simulador" aria-labelledby="cg-sim-titulo" className="cg-sim">
      <div className="cg-sim-grade">
        <h2 id="cg-sim-titulo" className="cg-sim-titulo">
          Quanto da gravata vira lua de mel.
        </h2>

        <div className="cg-sim-controles">
          <Regua
            rotulo="Convidados"
            valor={convidados}
            min={50}
            max={500}
            passo={10}
            exibir={(v) => `${v} pessoas`}
            mudar={setConvidados}
          />
          <Regua
            rotulo="Valor de cada pedaço"
            valor={cota}
            min={10}
            max={100}
            passo={5}
            exibir={(v) => formatBRL(v * 100)}
            mudar={setCota}
          />
          <Regua
            rotulo="Pedaços por convidado"
            valor={porConvidado}
            min={1}
            max={5}
            passo={1}
            exibir={(v) => `${v} ${v === 1 ? 'pedaço' : 'pedaços'}`}
            mudar={setPorConvidado}
          />
        </div>

        {/* No celular o valor vem antes das réguas: mexer numa régua mostra o resultado à vista */}
        <div className="cg-sim-resultado">
          <p className="cg-sim-rotulo">Chega na conta de vocês</p>
          <p className="cg-sim-liquido">{formatBRL(Math.round(liquido / 100) * 100)}</p>

          <div className="cg-sim-cartela">
            <div
              className="cg-sim-fita"
              role="img"
              aria-label={`${r.vendidos} de ${CARTELA_MAXIMA} pedaços da gravata`}
            >
              <span className="cg-sim-fita-vendido" style={{ transform: `scaleX(${ocupacao})` }} />
              {MARCAS.map((m) => (
                <span key={m} className="cg-sim-fita-marca" style={{ left: `${(m / CARTELA_MAXIMA) * 100}%` }}>
                  {m.toLocaleString('pt-BR')}
                </span>
              ))}
            </div>
            <p className="cg-sim-ocupacao">
              {r.vendidos.toLocaleString('pt-BR')} de {CARTELA_MAXIMA.toLocaleString('pt-BR')} pedaços da gravata
              {r.limitado ? '. A gravata vai até 2.000 pedaços; a conta parou aí.' : '.'}
            </p>
          </div>
        </div>

        <div className="cg-sim-detalhe">
          <dl className="cg-sim-conta">
            <div>
              <dt>{r.vendidos.toLocaleString('pt-BR')} pedaços vendidos</dt>
              <dd>{formatBRL(r.brutoCentavos)}</dd>
            </div>
            <div>
              <dt>Taxa do Corta-Gravata, 4,9%</dt>
              <dd>− {formatBRL(r.taxaCentavos)}</dd>
            </div>
            <div>
              <dt>Fica com vocês por pedaço</dt>
              <dd>{formatBRL(r.liquidoPorNumeroCentavos)}</dd>
            </div>
          </dl>
          <p className="cg-sim-nota">
            Estimativa. Sem mensalidade: a taxa só existe sobre pedaço pago, e o saque vai por PIX
            para a chave de vocês.
          </p>
        </div>
      </div>
      <p className="cg-sr" role="status">
        {anuncio}
      </p>
    </section>
  );
}
