'use client';

import { useId, useState } from 'react';
import { formatBRL } from '@/lib/money';
import { useInterpolado } from './useInterpolado';

export const TAXA = 0.049;

type Regua = {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  exibir: (v: number) => string;
  mudar: (v: number) => void;
};

function Regua({ rotulo, valor, min, max, passo, exibir, mudar }: Regua) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-medium">
          {rotulo}
        </label>
        <output htmlFor={id} className="numeral font-semibold">
          {exibir(valor)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="regua"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => mudar(Number(e.target.value))}
      />
    </div>
  );
}

export function Simulador() {
  const [convidados, setConvidados] = useState(150);
  const [cota, setCota] = useState(20);
  const [porConvidado, setPorConvidado] = useState(2);

  const numeros = convidados * porConvidado;
  const bruto = numeros * cota * 100;
  const taxa = Math.round(bruto * TAXA);
  const liquido = bruto - taxa;
  const liquidoExibido = useInterpolado(liquido);

  return (
    <section
      id="simulador"
      aria-labelledby="simulador-titulo"
      className="campo-cobalto bg-cobalto text-papel py-section px-6 sm:px-12"
    >
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="simulador-titulo" className="titulo text-title max-w-header">
            Quanto da gravata vira lua de mel.
          </h2>
          <div className="mt-10 space-y-6">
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
              rotulo="Valor de cada número"
              valor={cota}
              min={10}
              max={100}
              passo={5}
              exibir={(v) => formatBRL(v * 100)}
              mudar={setCota}
            />
            <Regua
              rotulo="Números por convidado"
              valor={porConvidado}
              min={1}
              max={5}
              passo={1}
              exibir={(v) => `${v} ${v === 1 ? 'número' : 'números'}`}
              mudar={setPorConvidado}
            />
          </div>
        </div>

        <div className="flex flex-col justify-end lg:col-span-7 lg:pl-12">
          <p className="rotulo text-cobalto-claro">Chega na conta dos noivos</p>
          <p className="titulo numeral mt-3 text-numero" aria-live="polite">
            {formatBRL(Math.round(liquidoExibido / 100) * 100)}
          </p>
          <dl className="mt-8 max-w-content-narrow divide-y divide-papel/20 border-t border-papel/20">
            <div className="flex justify-between gap-4 py-3">
              <dt>{numeros.toLocaleString('pt-BR')} números vendidos</dt>
              <dd className="numeral">{formatBRL(bruto)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt>Taxa da plataforma, 4,9%</dt>
              <dd className="numeral">− {formatBRL(taxa)}</dd>
            </div>
          </dl>
          <p className="mt-4 max-w-content-narrow text-caption text-papel/75">
            Sem mensalidade. A taxa só existe sobre número pago, e o saque vai por PIX para a chave
            dos noivos.
          </p>
        </div>
      </div>
    </section>
  );
}
