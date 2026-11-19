'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Scissors } from 'lucide-react';
import { formatBRL } from '@/lib/money';
import { GravataPalco, PEDACOS, type GravataHandle, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, COTA_CENTAVOS, TAXA, usePlacar, valorDaCota } from './comum';
import { instrument } from './fontes';

/*
 * Capítulos: a rolagem conta a festa. O palco com a gravata fica preso na tela
 * enquanto os capítulos passam; a cada capítulo os convidados cortam mais dois
 * pedaços e o total gigante atrás da gravata cresce. Tocar na gravata também corta.
 */

const LIQUIDO_TOTAL = formatBRL(Math.round(PEDACOS * COTA_CENTAVOS * (1 - TAXA)));

const CAPITULOS = [
  {
    hora: '21h',
    titulo: 'Os convidados escolhem o número.',
    texto: 'Cada pedaço da gravata é um número da rifa. Pelo celular, cada convidado pega o seu.',
  },
  {
    hora: '21h40',
    titulo: 'O PIX cai na hora.',
    texto: 'Sem maquininha e sem troco. Quem prefere dinheiro vivo paga ao padrinho, que registra no modo padrinho.',
  },
  {
    hora: '23h',
    titulo: 'O telão mostra tudo.',
    texto: 'A cada número pago o telão da festa atualiza: a gravata encolhe e o total sobe.',
  },
  {
    hora: 'Meia noite',
    titulo: 'O sorteio fecha a noite.',
    texto: `Um número leva o prêmio. Vocês ficam com ${LIQUIDO_TOTAL} desta gravata, tudo menos a taxa de 4,9%.`,
  },
];

export function CapitulosHeroi() {
  const gravata = useRef<GravataHandle>(null);
  const placar = usePlacar();
  const cortadosRef = useRef(0);
  cortadosRef.current = placar.cortados;
  const capitulos = useRef<(HTMLElement | null)[]>([]);
  const [alvo, setAlvo] = useState(0);

  // Capítulo visível define quantos pedaços já deveriam estar cortados
  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const indice = Number((e.target as HTMLElement).dataset.indice);
          setAlvo(indice * 2);
        }
      },
      { threshold: 0.55 },
    );
    capitulos.current.forEach((c) => c && observador.observe(c));
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (alvo === 0) {
      if (cortadosRef.current > 0) gravata.current?.costurar();
      return;
    }
    const faltam = alvo - cortadosRef.current;
    if (faltam <= 0) return;
    const timers = Array.from({ length: faltam }, (_, i) =>
      window.setTimeout(() => {
        if (cortadosRef.current < alvo) gravata.current?.cortar();
      }, i * 260),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [alvo]);

  const visual: VisualDaCena = {
    tecido: { seda: '#b3123b', brilho: '#ffc2cf', filete: '#fbf4e6', numero: '#fbf4e6' },
    fonteDosNumeros: '--font-display',
    numeroItalico: true,
    escala: { largo: 1.0, estreito: 0.7 },
    topo: { largo: 4.4, estreito: 4.3 },
    lado: { largo: -0.42, estreito: 0 },
    sombra: { cor: '#7a3a3a', opacidade: 0.16 },
    luz: { ceu: '#fff6f0', chao: '#f0cfc4', hemisferio: 1.1, chave: 1.5, ambiente: 0.6 },
    faiscas: { cores: ['#fbf4e6', '#b58a5a', '#b3123b'], metal: false },
    rotulo: 'Gravata de seda carmim com oito pedaços numerados. Ela é cortada conforme a página rola; toque para cortar também.',
  };

  return (
    <section aria-labelledby="capitulos-titulo" className={`capitulos ${instrument.variable}`}>
      <div className="capitulos-palco palco">
        <p className="capitulos-total numeral" aria-hidden="true">
          {placar.total}
        </p>
        <GravataPalco
          ref={gravata}
          visual={visual}
          onCorte={(_n, x, y) => placar.registrarCorte(x, y)}
          onCostura={placar.zerar}
          className="palco-cena"
        />
        {placar.estouros.map((e) => (
          <span key={e.id} className="capitulos-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
            + {valorDaCota}
          </span>
        ))}
        <div className="capitulos-controle">
          <p className="numeral" aria-live="polite">
            {placar.cortados} de {PEDACOS} pedaços · {placar.total}
          </p>
          <button
            type="button"
            className="capitulos-tesoura"
            aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
            onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
          >
            {placar.acabou ? <RotateCcw className="size-4" aria-hidden="true" /> : <Scissors className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="capitulos-textos">
        <div className="capitulos-barra">
          <BarraDoPalco atual="/herois/capitulos" />
        </div>

        <article
          ref={(el) => {
            capitulos.current[0] = el;
          }}
          data-indice={0}
          className="capitulo capitulo-abertura"
        >
          <div className="capitulo-cartao">
            <p className="capitulo-rotulo">Rifa digital de casamento</p>
            <h1 id="capitulos-titulo" className="capitulo-titulo-grande">
              Corte um pedaço <em>do casamento.</em>
            </h1>
            <p className="capitulo-texto">
              Os convidados compram números no PIX, acompanham no telão e o dinheiro cai na conta dos
              noivos. Role para ver uma noite acontecer.
            </p>
            <div className="capitulo-acoes">
              <Link href="/cadastro" className="capitulo-principal">
                Criar a rifa do casamento
                <span aria-hidden="true">
                  <ArrowUpRight className="size-5" />
                </span>
              </Link>
              <Link href="/e/demo" className="capitulo-link">
                Ver uma festa de exemplo
              </Link>
            </div>
          </div>
        </article>

        {CAPITULOS.map((c, i) => (
          <article
            key={c.hora}
            ref={(el) => {
              capitulos.current[i + 1] = el;
            }}
            data-indice={i + 1}
            className="capitulo"
          >
            <div className="capitulo-cartao">
              <p className="capitulo-hora">{c.hora}</p>
              <h2 className="capitulo-titulo">{c.titulo}</h2>
              <p className="capitulo-texto">{c.texto}</p>
              {i === CAPITULOS.length - 1 ? (
                <Link href="/cadastro" className="capitulo-principal capitulo-principal-fim">
                  Criar a rifa do casamento
                  <span aria-hidden="true">
                    <ArrowUpRight className="size-5" />
                  </span>
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
