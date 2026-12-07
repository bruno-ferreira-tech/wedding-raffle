'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { RotateCcw, Scissors } from 'lucide-react';
import { GravataPalco, PEDACOS, type GravataHandle, type Tecido, type VisualDaCena } from './GravataPalco';
import { BarraDoPalco, Simbolo, usePlacar, valorDaCota } from './comum';

/*
 * Abertura. Referência travada: estrutura do template Doh Donuts da Aura
 * (título enorme e pesado ocupando a altura, objeto 3D grande saindo pela
 * borda, menu em pílula, selo com ponto, nenhum canto vazio). Do nosso ficam a
 * gravata, o corte e o azul com dourado. Contrato visual em apps/web/DESIGN.md.
 */

const TECIDOS: { id: string; nome: string; tecido: Tecido }[] = [
  // Marinho é o padrão: o tom que o cliente escolheu ao ver a gravata deitada
  { id: 'marinho', nome: 'azul marinho', tecido: { seda: '#1a2a56', brilho: '#8fa3d6', filete: '#d9a646', numero: '#ecd9a6' } },
  { id: 'royal', nome: 'azul royal', tecido: { seda: '#2547a8', brilho: '#9db4f2', filete: '#e7cd8c', numero: '#f6f8fb' } },
  { id: 'ceu', nome: 'azul céu', tecido: { seda: '#8fb0ea', brilho: '#eef4ff', filete: '#0f1e3d', numero: '#0f1e3d' } },
  { id: 'ouro', nome: 'dourado', tecido: { seda: '#c99a3f', brilho: '#fff1c9', filete: '#0f1e3d', numero: '#0f1e3d' } },
];

const TESOURA =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 24 24' fill='%23f6f8fb' stroke='%230f1e3d' stroke-width='1.6' stroke-linecap='round'%3E%3Ccircle cx='6' cy='6' r='3'/%3E%3Ccircle cx='6' cy='18' r='3'/%3E%3Cpath d='M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12'/%3E%3C/svg%3E\") 6 12, pointer";

export function FitaHeroi({ naComparacao = true }: { naComparacao?: boolean }) {
  const gravata = useRef<GravataHandle>(null);
  const placar = usePlacar();
  const [tecidoId, setTecidoId] = useState('marinho');
  const tecido = TECIDOS.find((t) => t.id === tecidoId)!.tecido;

  const visual: VisualDaCena = {
    tecido,
    fonteDosNumeros: '--font-display',
    escala: { largo: 1.85, estreito: 0.72, tablet: 1.1 },
    encolherEmTelaMedia: true,
    topo: { largo: 0.15, estreito: -0.1, tablet: -0.8 },
    lado: { largo: 1.32, estreito: 1.32 },
    // Deitada entrando pela direita: a ponta aponta para o texto e os números leem 01 a 08
    giro: { largo: -Math.PI / 2, estreito: -Math.PI / 2 },
    sombra: { cor: '#0b1730', opacidade: 0.42 },
    luz: { ceu: '#eef3ff', chao: '#1d3a8a', hemisferio: 0.85, chave: 2.1, ambiente: 0.3 },
    faiscas: { cores: ['#c99a3f', '#e7cd8c', '#f6f8fb'], metal: false },
    cursor: TESOURA,
    rotulo: 'Gravata de seda com oito pedaços numerados. Toque na ponta para cortar um pedaço; arraste para balançar.',
  };

  return (
    <section
      aria-labelledby="fita-titulo"
      className="palco fita"
      data-primeiro-corte={placar.cortados === 0 ? '' : undefined}
    >
      {naComparacao ? (
        <BarraDoPalco atual="/herois/fita" />
      ) : (
        <header className="fita-barra">
          <Link href="/" className="fita-marca" aria-label="Corta-Gravata, página inicial">
            <Simbolo />
            <span className="fita-marca-nome">Corta-Gravata</span>
            <span className="fita-marca-sub" aria-hidden="true">
              Rifa de
              <br />
              casamento
            </span>
          </Link>
          <nav aria-label="Seções da página" className="fita-nav">
            <a href="#telao">O telão</a>
            <a href="#simulador">Quanto rende</a>
            <Link href="/login">Entrar</Link>
          </nav>
        </header>
      )}

      <div className="fita-bloco">
        <p className="fita-selo">
          <span className="fita-selo-ponto" aria-hidden="true" />
          Rifa de casamento no PIX
        </p>
        {/* avoid-ai-design-ignore: SD5. Pedido: a referência travada (Doh Donuts) troca a cor da última linha do título */}
        <h1 id="fita-titulo" className="fita-titulo">
          <span>Corte a</span> <span>gravata</span> <span className="fita-titulo-ouro">no PIX.</span>
        </h1>
        <div className="fita-corpo">
          <p className="fita-apoio">
            Cada pedaço vira um número da rifa. Os convidados escolhem pelo celular, pagam no PIX e o
            telão da festa mostra cada compra.
          </p>
          <div className="fita-acoes">
            <Link href="/cadastro" className="fita-botao">
              <span>Criar a rifa do casamento</span>
              <span className="fita-botao-canhoto">grátis</span>
            </Link>
            <Link href="/e/demo" className="fita-link">
              Ver uma festa de exemplo
            </Link>
          </div>
        </div>
      </div>

      <GravataPalco
        ref={gravata}
        visual={visual}
        onCorte={(_n, x, y) => placar.registrarCorte(x, y)}
        onCostura={placar.zerar}
        className="palco-cena"
      />

      {/* Onde cortar: o tracejado e a tesoura ficam sobre a costura do próximo pedaço */}
      <div className="fita-corte" aria-hidden="true">
        <span className="fita-corte-tesoura">
          <Scissors className="size-5" strokeWidth={1.75} />
        </span>
      </div>

      {placar.estouros.map((e) => (
        <span key={e.id} className="fita-estouro numeral" style={{ left: e.x, top: e.y }} aria-hidden="true">
          + {valorDaCota}
        </span>
      ))}

      {/* Etiqueta presa à linha de corte: quanto a gravata já rendeu e o corte pelo teclado */}
      <div className="fita-etiqueta">
        <div className="fita-etiqueta-linha">
          <p className="fita-etiqueta-valor" aria-live="polite">
            <span className="numeral">{placar.total}</span>
            <span className="fita-etiqueta-conta">
              {placar.cortados} de {PEDACOS} pedaços vendidos
            </span>
          </p>
          <button
            type="button"
            className="fita-tesoura"
            aria-label={placar.acabou ? 'Costurar uma gravata nova' : 'Cortar um pedaço'}
            onClick={() => (placar.acabou ? gravata.current?.costurar() : gravata.current?.cortar())}
          >
            {placar.acabou ? <RotateCcw className="size-5" aria-hidden="true" /> : <Scissors className="size-5" aria-hidden="true" />}
          </button>
        </div>
        <div className="fita-tecidos" role="group" aria-label="Tecido da gravata">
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
      </div>
    </section>
  );
}
