'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Scissors } from 'lucide-react';
import { GravataPalco, type GravataHandle, type Tecido, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, usePlacar, valorDaCota } from './comum';
import { instrument } from './fontes';

/*
 * Brinde Moderno: rosé creme, título fino em três linhas e a gravata passando
 * entre elas. "Corte" e "do casamento." ficam atrás da seda, "um pedaço" fica
 * na frente. Cartões manteiga flutuam em profundidade; cada corte pousa um
 * cartão novo entre as letras.
 */

const TECIDOS: { id: string; nome: string; tecido: Tecido }[] = [
  { id: 'carmim', nome: 'carmim', tecido: { seda: '#b3123b', brilho: '#ffc2cf', filete: '#fbf4e6', numero: '#fbf4e6' } },
  { id: 'vinho', nome: 'vinho', tecido: { seda: '#6b1e3a', brilho: '#f0a6bd', filete: '#fbf4e6', numero: '#fbf4e6' } },
  { id: 'oliva', nome: 'oliva', tecido: { seda: '#5e6b3a', brilho: '#dfe8b8', filete: '#fbf4e6', numero: '#fbf4e6' } },
  { id: 'marinho', nome: 'marinho', tecido: { seda: '#23305a', brilho: '#b4c2f0', filete: '#fbf4e6', numero: '#fbf4e6' } },
];

// Cartões fixos: posição em % do palco, profundidade de 1 (longe) a 3 (perto).
// No celular só os marcados com mx e my aparecem, nessas posições.
const CARTOES = [
  { n: 7, x: 11, y: 44, p: 1, r: -6, mx: 13, my: 47 },
  { n: 19, x: 80, y: 22, p: 2, r: 5, mx: 86, my: 14 },
  { n: 33, x: 90, y: 66, p: 3, r: 4 },
  { n: 41, x: 73, y: 60, p: 1, r: -4 },
  { n: 52, x: 88, y: 42, p: 3, r: -8 },
  { n: 64, x: 22, y: 33, p: 2, r: 7 },
];

type Pouso = { id: number; numero: number; x: number; y: number; r: number; dx: number; dy: number };

export function BrindeHeroi() {
  const gravata = useRef<GravataHandle>(null);
  const palco = useRef<HTMLElement>(null);
  const linhaFrente = useRef<HTMLSpanElement>(null);
  const placar = usePlacar();
  const [tecidoId, setTecidoId] = useState('carmim');
  const [pousos, setPousos] = useState<Pouso[]>([]);
  const tecido = TECIDOS.find((t) => t.id === tecidoId)!.tecido;

  const visual: VisualDaCena = {
    tecido,
    fonteDosNumeros: '--font-display',
    numeroItalico: true,
    escala: { largo: 1.12, estreito: 0.72 },
    topo: { largo: 5.5, estreito: 4.2 },
    sombra: { cor: '#7a3a3a', opacidade: 0.16 },
    luz: { ceu: '#fff6f0', chao: '#f0cfc4', hemisferio: 1.1, chave: 1.5, ambiente: 0.6 },
    faiscas: { cores: ['#fbf4e6', '#b58a5a', tecido.seda], metal: false },
    rotulo: 'Gravata de seda com oito pedaços numerados, entre as linhas do título. Arraste para balançar, toque para cortar.',
  };

  // As letras de "um pedaço" se afastam quando o ponteiro passa por elas
  useEffect(() => {
    const el = palco.current;
    const linha = linhaFrente.current;
    if (!el || !linha) return;
    const aoMover = (e: PointerEvent) => {
      const r = linha.getBoundingClientRect();
      const dentro = e.clientY > r.top && e.clientY < r.bottom && e.clientX > r.left && e.clientX < r.right;
      linha.classList.toggle('brinde-aberto', dentro);
    };
    el.addEventListener('pointermove', aoMover);
    return () => el.removeEventListener('pointermove', aoMover);
  }, []);

  const aoCortar = (numero: number, x?: number, y?: number) => {
    placar.registrarCorte(x, y);
    if (x === undefined || y === undefined || !palco.current) return;
    const { width, height } = palco.current.getBoundingClientRect();
    // Pousa no terço de baixo, fora do eixo da gravata
    const lado = numero % 2 === 0 ? 1 : -1;
    const destinoX = width / 2 + lado * (width * (0.16 + Math.random() * 0.14));
    const destinoY = height * (0.5 + Math.random() * 0.14);
    setPousos((p) => [
      ...p,
      {
        id: Date.now() + numero,
        numero,
        x: destinoX,
        y: destinoY,
        r: (Math.random() - 0.5) * 14,
        dx: x - destinoX,
        dy: y - destinoY,
      },
    ]);
  };

  return (
    <section
      ref={palco}
      aria-labelledby="brinde-titulo"
      className={`palco brinde ${instrument.variable}`}
      style={{ ['--destaque' as string]: tecido.seda }}
    >
      <BarraDoPalco atual="/herois/brinde" />

      {CARTOES.map((c) => (
        <span
          key={c.n}
          className="brinde-cartao"
          data-perto={c.p}
          data-celular={c.mx !== undefined ? '' : undefined}
          style={{
            ['--x' as string]: `${c.x}%`,
            ['--y' as string]: `${c.y}%`,
            ['--mx' as string]: `${c.mx ?? c.x}%`,
            ['--my' as string]: `${c.my ?? c.y}%`,
            ['--r' as string]: `${c.r}deg`,
            ['--p' as string]: c.p,
          }}
          aria-hidden="true"
        >
          <span className="brinde-cartao-num">Nº {String(c.n).padStart(2, '0')}</span>
          <span className="numeral">{valorDaCota}</span>
        </span>
      ))}

      <h1 id="brinde-titulo" className="palco-titulo brinde-titulo">
        <span className="brinde-linha brinde-tras">Corte</span>{' '}
        <span ref={linhaFrente} className="brinde-linha brinde-frente">
          um pedaço
        </span>{' '}
        <span className="brinde-linha brinde-tras">do casamento.</span>
      </h1>

      <GravataPalco
        ref={gravata}
        visual={visual}
        onCorte={aoCortar}
        onCostura={() => {
          placar.zerar();
          setPousos([]);
        }}
        className="palco-cena"
      />

      {pousos.map((p) => (
        <span
          key={p.id}
          className="brinde-pouso"
          style={{
            left: p.x,
            top: p.y,
            ['--r' as string]: `${p.r}deg`,
            ['--dx' as string]: `${p.dx}px`,
            ['--dy' as string]: `${p.dy}px`,
          }}
          aria-hidden="true"
        >
          <span className="brinde-cartao-num">Nº {String(p.numero).padStart(2, '0')}</span>
          <span className="numeral">vendido</span>
        </span>
      ))}
      {placar.estouros.map((e) => (
        <span key={e.id} className="brinde-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
          + {valorDaCota}
        </span>
      ))}

      <div className="brinde-selo" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <defs>
            <path id="brinde-trilho" d="M60 60 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0" />
          </defs>
          <circle cx="60" cy="60" r="58" fill="none" stroke="currentColor" strokeWidth="1" />
          <g className="brinde-selo-anel">
            <text fontSize="8.4" letterSpacing="1.6" fill="currentColor">
              <textPath href="#brinde-trilho">4,9% POR NÚMERO PAGO · DIRETO NA CONTA DOS NOIVOS ·</textPath>
            </text>
          </g>
          <text x="60" y="67" textAnchor="middle" fontSize="22" fontStyle="italic" fill="currentColor" style={{ fontFamily: 'var(--font-display)' }}>
            PIX
          </text>
        </svg>
      </div>

      <div className="palco-base brinde-base">
        <div className="brinde-esquerda">
          <p className="brinde-rotulo">Rifa digital de casamento</p>
          <p className="brinde-apoio">
            Os convidados compram números pelo celular, no PIX. O telão mostra tudo ao vivo e o
            dinheiro cai na conta dos noivos.
          </p>
        </div>

        <div className="brinde-acoes">
          <Link href="/cadastro" className="brinde-principal">
            Criar a rifa do casamento
            <span aria-hidden="true">
              <ArrowUpRight className="size-5" />
            </span>
          </Link>
          <Link href="/e/demo" className="brinde-secundario">
            Ver uma festa de exemplo
          </Link>
        </div>

        <div className="brinde-direita">
          <div className="brinde-tecidos" role="group" aria-label="Tecido da gravata">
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
          <div className="brinde-contador">
            <div>
              <p className="brinde-contador-rotulo">Arrecadado na brincadeira</p>
              <p className="brinde-contador-valor numeral" aria-live="polite">
                {placar.total}
              </p>
            </div>
            <button
              type="button"
              className="brinde-tesoura"
              aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
              onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
            >
              {placar.acabou ? <RotateCcw className="size-4" aria-hidden="true" /> : <Scissors className="size-4" aria-hidden="true" />}
            </button>
          </div>
          <p className="brinde-micro">
            {placar.acabou ? 'Quem pegou o buquê já sabe. Falta a gravata.' : 'Arraste para balançar. Toque para cortar.'}
          </p>
        </div>
      </div>
    </section>
  );
}
