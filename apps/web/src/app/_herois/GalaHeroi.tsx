'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { RotateCcw, Scissors } from 'lucide-react';
import { GravataPalco, type GravataHandle, type Tecido, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, usePlacar, valorDaCota } from './comum';
import { manrope, playfair } from './fontes';

/*
 * Meia Noite no Salão: gala noturna. A gravata pende sob um facho de luz de
 * vitrine, CORTA fica atrás em champanhe apagado e "gravata" atravessa a base,
 * na frente da seda. Cada corte risca uma lâmina de luz e soma no contador.
 */

const SEDAS: { id: string; nome: string; tecido: Tecido; tom: string }[] = [
  { id: 'esmeralda', nome: 'esmeralda', tom: '#0f5a42', tecido: { seda: '#0f5a42', brilho: '#9fe0c4', filete: '#b8924a', numero: '#e8d3a3' } },
  { id: 'bordo', nome: 'bordô', tom: '#6a1830', tecido: { seda: '#6a1830', brilho: '#f0a3b4', filete: '#b8924a', numero: '#e8d3a3' } },
  { id: 'marfim', nome: 'marfim', tom: '#e9dfc9', tecido: { seda: '#e9dfc9', brilho: '#ffffff', filete: '#b8924a', numero: '#2a2216' } },
  { id: 'meianoite', nome: 'azul meia noite', tom: '#1b2a52', tecido: { seda: '#1b2a52', brilho: '#9fb4f0', filete: '#b8924a', numero: '#e8d3a3' } },
];

export function GalaHeroi() {
  const gravata = useRef<GravataHandle>(null);
  const placar = usePlacar();
  const [sedaId, setSedaId] = useState('esmeralda');
  const [laminas, setLaminas] = useState<{ id: number; y: number; x: number }[]>([]);
  const seda = SEDAS.find((s) => s.id === sedaId)!;

  const visual: VisualDaCena = {
    tecido: seda.tecido,
    fonteDosNumeros: '--font-playfair',
    numeroItalico: true,
    escala: { largo: 1.22, estreito: 0.8 },
    topo: { largo: 5.35, estreito: 4.2 },
    luz: { ceu: '#ffe9c2', chao: '#04120e', hemisferio: 0.35, chave: 2.6, ambiente: 0.4, deCima: true },
    particulas: { quantidade: 38, cores: ['#e8d3a3', '#b8924a', '#f6efe0', '#e8d3a3'], metal: true, forma: 'lasca' },
    faiscas: { cores: ['#e8d3a3', '#b8924a', '#8a1c38'], metal: true },
    rotulo: 'Gravata de seda com oito pedaços numerados sob um facho de luz. Arraste para balançar, toque para cortar.',
  };

  const aoCortar = (_numero: number, x?: number, y?: number) => {
    placar.registrarCorte(x, y);
    if (x === undefined || y === undefined) return;
    const id = Date.now();
    setLaminas((l) => [...l, { id, x, y }]);
    window.setTimeout(() => setLaminas((l) => l.filter((i) => i.id !== id)), 400);
  };

  return (
    <section
      aria-labelledby="gala-titulo"
      className={`palco gala ${playfair.variable} ${manrope.variable}`}
      style={{ ['--seda' as string]: seda.tom }}
    >
      <div className="gala-facho" aria-hidden="true" />
      <BarraDoPalco atual="/herois/gala" />

      <h1 id="gala-titulo" className="palco-titulo">
        <span className="gala-corta">Corta</span> <span className="gala-gravata">gravata</span>
      </h1>

      <GravataPalco
        ref={gravata}
        visual={visual}
        onCorte={aoCortar}
        onCostura={placar.zerar}
        className="palco-cena"
      />
      <div className="gala-piso" aria-hidden="true" />

      {laminas.map((l) => (
        <span key={l.id} className="gala-lamina" style={{ left: l.x, top: l.y }} aria-hidden="true" />
      ))}
      {placar.estouros.map((e) => (
        <span key={e.id} className="gala-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
          + {valorDaCota}
        </span>
      ))}

      <p className="gala-rotulo">Rifa digital de casamento</p>

      <div className="gala-contador">
        <p className="gala-contador-rotulo">Seus convidados cortariam</p>
        <p className="gala-contador-valor numeral" aria-live="polite">
          {placar.total}
        </p>
        <p className="gala-contador-nota">
          {placar.acabou ? 'numa gravata só.' : 'Arraste para balançar, toque para cortar.'}
        </p>
      </div>

      <div className="palco-base gala-base">
        <p className="gala-apoio">
          Os convidados compram números pelo PIX, o telão mostra tudo ao vivo e o dinheiro cai direto
          na conta dos noivos.
        </p>
        <div className="gala-acoes">
          <Link href="/cadastro" className="gala-principal">
            Criar a rifa do casamento
          </Link>
          <Link href="/e/demo" className="gala-secundario">
            Ver uma festa de exemplo
          </Link>
        </div>
        <div className="gala-controles">
          <p className="gala-valor-celular numeral">{placar.total}</p>
          <div className="gala-sedas" role="group" aria-label="Seda da gravata">
            {SEDAS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === sedaId}
                aria-label={`Seda ${s.nome}`}
                onClick={() => setSedaId(s.id)}
                style={{ ['--amostra' as string]: s.tom }}
              />
            ))}
          </div>
          <button
            type="button"
            className="gala-tesoura"
            aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
            onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
          >
            {placar.acabou ? <RotateCcw className="size-4" aria-hidden="true" /> : <Scissors className="size-4" aria-hidden="true" />}
          </button>
        </div>
        <p className="gala-micro">Taxa de 4,9% por número pago · Sem mensalidade</p>
      </div>
    </section>
  );
}
