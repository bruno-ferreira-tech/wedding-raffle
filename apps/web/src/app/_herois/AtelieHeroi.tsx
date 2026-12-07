'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Scissors } from 'lucide-react';
import { GravataPalco, PEDACOS, type GravataHandle, type Tecido, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, liquidoPorNumero, usePlacar, valorDaCota } from './comum';

/*
 * Ateliê do Nó: alfaiataria festiva. Creme algodão, verde garrafa e bronze.
 * A gravata desce de fora da tela, na frente de CORTA e atrás de "gravata".
 * Cada pedaço cortado vira um canhoto de papel que voa para a pilha.
 */

const TECIDOS: { id: string; nome: string; tecido: Tecido }[] = [
  { id: 'garrafa', nome: 'verde garrafa', tecido: { seda: '#1f3a2e', brilho: '#7fae96', filete: '#c9a66b', numero: '#f3ebdd' } },
  { id: 'vinho', nome: 'vinho', tecido: { seda: '#5b1f2a', brilho: '#d9909c', filete: '#c9a66b', numero: '#f3ebdd' } },
  { id: 'marinho', nome: 'marinho', tecido: { seda: '#1e2a44', brilho: '#8fa3cf', filete: '#c9a66b', numero: '#f3ebdd' } },
  { id: 'grafite', nome: 'grafite', tecido: { seda: '#3a3835', brilho: '#bdb7ad', filete: '#c9a66b', numero: '#f3ebdd' } },
];

const TESOURA =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 24 24' fill='%23f3ebdd' stroke='%238a5a2b' stroke-width='1.6' stroke-linecap='round'%3E%3Ccircle cx='6' cy='6' r='3'/%3E%3Ccircle cx='6' cy='18' r='3'/%3E%3Cpath d='M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12'/%3E%3C/svg%3E\") 6 12, pointer";

const MENSAGENS = [
  'Toque num pedaço. Sim, pode cortar.',
  'Pedaço nº 1 vendido. Alguém está feliz.',
  'Pedaço nº 2 vendido. A tia já pediu outro.',
  'Pedaço nº 3 vendido. O padrinho comprou dois.',
  'Pedaço nº 4 vendido. Metade da gravata já foi.',
  'Pedaço nº 5 vendido. O noivo começou a se preocupar.',
  'Pedaço nº 6 vendido. Faltam dois.',
  'Pedaço nº 7 vendido. Último pedaço!',
  'Todos vendidos. Chama outra gravata.',
];

type Voo = { id: number; x: number; y: number; dx: number; dy: number; numero: number };

export function AtelieHeroi() {
  const gravata = useRef<GravataHandle>(null);
  const pilha = useRef<HTMLDivElement>(null);
  const palco = useRef<HTMLElement>(null);
  const placar = usePlacar();
  const [tecidoId, setTecidoId] = useState('garrafa');
  const [voos, setVoos] = useState<Voo[]>([]);
  const [aberto, setAberto] = useState<number | null>(null);
  const tecido = TECIDOS.find((t) => t.id === tecidoId)!.tecido;

  const visual: VisualDaCena = {
    tecido,
    fonteDosNumeros: '--font-display',
    escala: { largo: 1.25, estreito: 0.7 },
    topo: { largo: 5.45, estreito: 4.2 },
    sombra: { cor: '#5a4630', opacidade: 0.2 },
    luz: { ceu: '#fff8ec', chao: '#d9c9ad', hemisferio: 1, chave: 1.6, ambiente: 0.55 },
    faiscas: { cores: ['#f3ebdd', '#e6d9c0', '#c9a66b'], metal: false },
    cursor: TESOURA,
    rotulo: 'Gravata de seda com oito pedaços numerados. Arraste para balançar, toque para cortar.',
  };

  const aoCortar = (numero: number, x?: number, y?: number) => {
    placar.registrarCorte(undefined, undefined);
    if (x === undefined || y === undefined || !pilha.current || !palco.current) return;
    const alvo = pilha.current.getBoundingClientRect();
    const base = palco.current.getBoundingClientRect();
    const id = Date.now() + numero;
    setVoos((v) => [
      ...v,
      {
        id,
        x,
        y,
        dx: alvo.left - base.left + alvo.width / 2 - x,
        dy: alvo.top - base.top + alvo.height / 2 - y,
        numero,
      },
    ]);
    window.setTimeout(() => setVoos((v) => v.filter((voo) => voo.id !== id)), 760);
  };

  return (
    <section ref={palco} aria-labelledby="atelie-titulo" className="palco atelie">
      <svg className="atelie-pesponto" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {[150, 230, 310, 400, 500, 610].map((r, i) => (
          <ellipse
            key={r}
            cx={720 + i * 6}
            cy={430 - i * 4}
            rx={r * 1.25}
            ry={r * 0.82}
            transform={`rotate(${-8 + i * 3} 720 430)`}
          />
        ))}
      </svg>

      <BarraDoPalco atual="/herois/atelie" />

      <h1 id="atelie-titulo" className="palco-titulo">
        <span className="atelie-corta">Corta</span>{' '}
        <span className="atelie-gravata">gravata</span>
      </h1>

      <GravataPalco
        ref={gravata}
        visual={visual}
        onCorte={aoCortar}
        onCostura={placar.zerar}
        className="palco-cena"
      />

      {/* Canhotos flutuando em profundidades diferentes; o primeiro fica atrás da gravata */}
      {[
        { n: 14, nome: 'Marina', classe: 'atelie-canhoto-tras' },
        { n: 27, nome: 'Padrinho Davi', classe: 'atelie-canhoto-frente' },
      ].map((c) => (
        <button
          key={c.n}
          type="button"
          className={`atelie-canhoto ${c.classe}`}
          aria-expanded={aberto === c.n}
          onClick={() => setAberto((a) => (a === c.n ? null : c.n))}
        >
          <span className="atelie-canhoto-num">nº {c.n}</span>
          <span>{c.nome}</span>
          <span className="atelie-canhoto-valor">{valorDaCota}</span>
          {aberto === c.n ? (
            <span className="atelie-canhoto-detalhe">
              Pago no PIX. Sobram {liquidoPorNumero} para os noivos.
            </span>
          ) : null}
        </button>
      ))}

      {voos.map((v) => (
        <span
          key={v.id}
          className="atelie-voo"
          style={{ left: v.x, top: v.y, ['--dx' as string]: `${v.dx}px`, ['--dy' as string]: `${v.dy}px` }}
          aria-hidden="true"
        >
          nº {String(v.numero).padStart(2, '0')}
        </span>
      ))}

      <div className="palco-base atelie-base">
        <div className="atelie-texto">
          <p className="atelie-rotulo">Rifa digital de casamento</p>
          <p className="atelie-apoio">
            Seus convidados compram números no PIX, o telão mostra tudo ao vivo e o sorteio
            acontece na festa. O dinheiro cai na conta de vocês.
          </p>
          <div className="atelie-acoes">
            <Link href="/cadastro" className="atelie-pilula">
              Criar a rifa do casamento
              <span aria-hidden="true">
                <ArrowUpRight className="size-5" />
              </span>
            </Link>
            <Link href="/e/demo" className="atelie-link">
              Ver uma festa de exemplo
            </Link>
          </div>
        </div>

        <div className="atelie-lado">
          <div className="atelie-fita" role="group" aria-label="Tecido da gravata">
            {TECIDOS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === tecidoId}
                aria-label={`Tecido ${t.nome}`}
                onClick={() => setTecidoId(t.id)}
                style={{ ['--amostra' as string]: t.tecido.seda }}
              />
            ))}
          </div>
          <div className="atelie-placar">
            <div ref={pilha} className="atelie-pilha" aria-hidden="true">
              {Array.from({ length: placar.cortados }, (_, i) => (
                <span key={i} style={{ ['--i' as string]: i }} />
              ))}
            </div>
            <div>
              <p className="atelie-placar-rotulo">arrecadado nesta gravata</p>
              <p className="atelie-placar-valor numeral">{placar.total}</p>
            </div>
            <button
              type="button"
              className="atelie-tesoura"
              aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
              onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
            >
              {placar.acabou ? <RotateCcw className="size-5" aria-hidden="true" /> : <Scissors className="size-5" aria-hidden="true" />}
            </button>
          </div>
          <p className="atelie-dica" aria-live="polite">
            {MENSAGENS[Math.min(placar.cortados, PEDACOS)]}
          </p>
        </div>
      </div>
    </section>
  );
}
