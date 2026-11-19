'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { RotateCcw, Scissors } from 'lucide-react';
import { GravataPalco, PEDACOS, type GravataHandle, type Tecido, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, liquidoPorNumero, usePlacar, valorDaCota } from './comum';
import { manrope, playfair } from './fontes';

/*
 * Vitrine: tela dividida. À esquerda, o convite em coluna de texto; à direita,
 * a gravata exposta num arco de joalheria com luz de cima e uma plaqueta de
 * museu embaixo. O corte acontece dentro do arco.
 */

const SEDAS: { id: string; nome: string; tecido: Tecido }[] = [
  { id: 'esmeralda', nome: 'esmeralda', tecido: { seda: '#0f5a42', brilho: '#9fe0c4', filete: '#b8924a', numero: '#e8d3a3' } },
  { id: 'bordo', nome: 'bordô', tecido: { seda: '#6a1830', brilho: '#f0a3b4', filete: '#b8924a', numero: '#e8d3a3' } },
  { id: 'marfim', nome: 'marfim', tecido: { seda: '#e9dfc9', brilho: '#ffffff', filete: '#b8924a', numero: '#2a2216' } },
  { id: 'meianoite', nome: 'azul meia noite', tecido: { seda: '#1b2a52', brilho: '#9fb4f0', filete: '#b8924a', numero: '#e8d3a3' } },
];

export function VitrineHeroi() {
  const gravata = useRef<GravataHandle>(null);
  const placar = usePlacar();
  const [sedaId, setSedaId] = useState('esmeralda');
  const seda = SEDAS.find((s) => s.id === sedaId)!;

  const visual: VisualDaCena = {
    tecido: seda.tecido,
    fonteDosNumeros: '--font-playfair',
    numeroItalico: true,
    escala: { largo: 0.98, estreito: 0.86 },
    topo: { largo: 4.6, estreito: 4.4 },
    luz: { ceu: '#ffe9c2', chao: '#04120e', hemisferio: 0.4, chave: 2.6, ambiente: 0.45, deCima: true },
    particulas: { quantidade: 18, cores: ['#e8d3a3', '#b8924a', '#f6efe0'], metal: true, forma: 'lasca' },
    faiscas: { cores: ['#e8d3a3', '#b8924a', '#8a1c38'], metal: true },
    rotulo: 'Gravata de seda exposta num arco de vitrine, com oito pedaços numerados. Arraste para balançar, toque para cortar.',
  };

  return (
    <section aria-labelledby="vitrine-titulo" className={`palco vitrine ${playfair.variable} ${manrope.variable}`}>
      <BarraDoPalco atual="/herois/vitrine" />

      <div className="vitrine-grade">
        <div className="vitrine-texto">
          <p className="vitrine-rotulo">Rifa digital de casamento</p>
          <h1 id="vitrine-titulo" className="vitrine-titulo">
            Uma gravata, <em>oito números,</em> uma noite inteira.
          </h1>
          <p className="vitrine-apoio">
            Os convidados escolhem o pedaço no celular, pagam no PIX e acompanham no telão. Na hora
            do brinde, o sorteio. O dinheiro vai direto para os noivos.
          </p>
          <div className="vitrine-acoes">
            <Link href="/cadastro" className="vitrine-principal">
              Criar a rifa do casamento
            </Link>
            <Link href="/e/demo" className="vitrine-secundario">
              Ver uma festa de exemplo
            </Link>
          </div>
          <dl className="vitrine-fatos">
            <div>
              <dt>Por número</dt>
              <dd className="numeral">{valorDaCota}</dd>
            </div>
            <div>
              <dt>Para os noivos</dt>
              <dd className="numeral">{liquidoPorNumero}</dd>
            </div>
            <div>
              <dt>Mensalidade</dt>
              <dd>nenhuma</dd>
            </div>
          </dl>
        </div>

        <figure className="vitrine-expositor">
          <div className="vitrine-arco">
            <GravataPalco
              ref={gravata}
              visual={visual}
              onCorte={(_n, x, y) => placar.registrarCorte(x, y)}
              onCostura={placar.zerar}
              className="palco-cena"
            />
            {placar.estouros.map((e) => (
              <span key={e.id} className="vitrine-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
                + {valorDaCota}
              </span>
            ))}
            <div className="vitrine-sedas" role="group" aria-label="Seda da gravata">
              {SEDAS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === sedaId}
                  aria-label={`Seda ${s.nome}`}
                  onClick={() => setSedaId(s.id)}
                  style={{ ['--amostra' as string]: s.tecido.seda }}
                />
              ))}
            </div>
          </div>
          <figcaption className="vitrine-plaqueta">
            <span>
              <em>Gravata nº 1</em> · seda {seda.nome}, oito pedaços
            </span>
            <span className="vitrine-plaqueta-valor numeral" aria-live="polite">
              {placar.cortados}/{PEDACOS} · {placar.total}
            </span>
            <button
              type="button"
              className="vitrine-tesoura"
              aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
              onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
            >
              {placar.acabou ? <RotateCcw className="size-4" aria-hidden="true" /> : <Scissors className="size-4" aria-hidden="true" />}
            </button>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
