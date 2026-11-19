'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { formatBRL } from '@/lib/money';
import { useInterpolado } from './useInterpolado';

/*
 * Seção 2 da landing nova: o telão ao vivo. Um telão de festa projetado no
 * escuro mostra a gravata (a mesma foto da abertura) encolhendo a cada PIX,
 * o total em dourado e as últimas compras. Plano em referencia/PLANO-LANDING.md.
 *
 * A demonstração usa 200 pedaços para o encolhimento ser visível a cada compra;
 * uma festa real pode ter até 2.000.
 */

const TOTAL_DE_PEDACOS = 200;
const VENDIDOS_INICIAIS = 112;
const COTA_CENTAVOS = 2000;
const INTERVALO_AUTOMATICO = 3200;

const CONVIDADOS = [
  'Tia Beatriz',
  'Primo Felipe',
  'Madrinha Júlia',
  'Seu Antônio',
  'Irmão Matheus',
  'Carol da faculdade',
  'Vó Nair',
  'Padrinho Lucas',
];

type Compra = { id: number; nome: string; pedacos: number };

const INICIAIS: Compra[] = [
  { id: 3, nome: 'Tio Carlos', pedacos: 4 },
  { id: 2, nome: 'Padrinho Lucas', pedacos: 2 },
  { id: 1, nome: 'Mariana, irmã da noiva', pedacos: 3 },
];

// Na foto deitada (nó à esquerda), o nó ocupa os primeiros 14% do comprimento
const FIM_DO_NO = 14;

function GravataDoTelao({ vendidos }: { vendidos: number }) {
  const resta = Math.max(0, 1 - vendidos / TOTAL_DE_PEDACOS);
  // O que já foi vendido sai pela ponta; fica só a sombra do pedaço
  const cortado = (100 - FIM_DO_NO) * (1 - resta);
  const foto = (
    <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="12vw" className="cg-telao-gravata-foto" />
  );
  return (
    <div className="cg-telao-gravata" aria-hidden="true">
      <div className="cg-telao-gravata-sombra">{foto}</div>
      <div className="cg-telao-gravata-resta" style={{ clipPath: `inset(0 ${cortado.toFixed(2)}% 0 0)` }}>
        {foto}
      </div>
      {resta > 0 ? <span className="cg-telao-gravata-corte" style={{ left: `${(100 - cortado).toFixed(2)}%` }} /> : null}
    </div>
  );
}

export function SecaoTelao() {
  const [vendidos, setVendidos] = useState(VENDIDOS_INICIAIS);
  const [compras, setCompras] = useState<Compra[]>(INICIAIS);
  const [aviso, setAviso] = useState('');
  // A festa automática pode ser pausada: conteúdo que se atualiza sozinho precisa de pausa (WCAG 2.2.2)
  const [pausado, setPausado] = useState(false);
  const vendidosAnimados = useInterpolado(vendidos, 600);
  const total = useInterpolado(vendidos * COTA_CENTAVOS, 600);
  const secao = useRef<HTMLElement>(null);
  const proximoId = useRef(10);

  const vendidosRef = useRef(VENDIDOS_INICIAIS);

  const registrar = (porQuem: 'visitante' | 'festa') => {
    const pedacos = 1 + Math.floor(Math.random() * 4);
    const nome = CONVIDADOS[Math.floor(Math.random() * CONVIDADOS.length)];
    const atual = vendidosRef.current;
    // Gravata acabou: a demonstração recomeça do ponto inicial
    const novo = atual >= TOTAL_DE_PEDACOS ? VENDIDOS_INICIAIS : Math.min(TOTAL_DE_PEDACOS, atual + pedacos);
    vendidosRef.current = novo;
    proximoId.current += 1;
    const id = proximoId.current;
    setVendidos(novo);
    setCompras((lista) => [{ id, nome, pedacos }, ...lista].slice(0, 4));
    // Só a compra que o visitante pediu é anunciada; as automáticas ficam em silêncio
    if (porQuem === 'visitante') {
      setAviso(`PIX de ${formatBRL(pedacos * COTA_CENTAVOS)} recebido. Total ${formatBRL(novo * COTA_CENTAVOS)}.`);
    }
  };

  // Enquanto a seção está na tela, a festa segue sozinha, devagar
  useEffect(() => {
    const el = secao.current;
    if (!el || pausado || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let relogio: number | undefined;
    const observador = new IntersectionObserver(([entrada]) => {
      window.clearInterval(relogio);
      if (entrada.isIntersecting) relogio = window.setInterval(() => registrar('festa'), INTERVALO_AUTOMATICO);
    }, { threshold: 0.4 });
    observador.observe(el);
    return () => {
      observador.disconnect();
      window.clearInterval(relogio);
    };
    // registrar só usa refs e setters estáveis
  }, [pausado]);

  return (
    <section ref={secao} id="telao" aria-labelledby="cg-telao-titulo" className="cg-telao">
      <div className="cg-telao-grade">
        <div className="cg-telao-texto">
          <h2 id="cg-telao-titulo" className="cg-telao-titulo">
            No telão, a gravata encolhe a cada PIX.
          </h2>
          <p className="cg-telao-apoio">
            Abra o link do telão no notebook ligado ao projetor do salão. Cada pedaço pago aparece na
            hora, com o nome de quem comprou, e o total sobe na frente de todo mundo.
          </p>
        </div>

        <figure className="cg-telao-tela">
          <div className="cg-telao-cabecalho">
            <span>Mariana e Gabriel</span>
            <button
              type="button"
              className="cg-telao-ao-vivo"
              aria-label={pausado ? 'Continuar a simulação da festa' : 'Pausar a simulação da festa'}
              data-pausado={pausado ? '' : undefined}
              onClick={() => setPausado((p) => !p)}
            >
              {pausado ? 'pausado' : 'ao vivo'}
            </button>
          </div>

          <GravataDoTelao vendidos={vendidosAnimados} />

          <div className="cg-telao-numeros">
            <div>
              <p className="cg-telao-rotulo">Arrecadado na festa</p>
              <p className="cg-telao-total">{formatBRL(Math.round(total / 100) * 100)}</p>
            </div>
            <p className="cg-telao-contagem">
              <span>{Math.round(vendidosAnimados)}</span> de {TOTAL_DE_PEDACOS} pedaços
            </p>
          </div>

          <ul className="cg-telao-compras" aria-label="Últimas compras no telão">
            {compras.map((c) => (
              <li key={c.id}>
                <span className="cg-telao-nome">{c.nome}</span>
                <span className="cg-telao-qtd">
                  {c.pedacos} {c.pedacos === 1 ? 'pedaço' : 'pedaços'}
                </span>
                <span className="cg-telao-valor">{formatBRL(c.pedacos * COTA_CENTAVOS)}</span>
              </li>
            ))}
          </ul>
          <figcaption className="cg-sr">Simulação do telão da festa</figcaption>
        </figure>

        {/* No celular o botão fica depois do telão, para o efeito acontecer à vista */}
        <div className="cg-telao-acao">
          <button type="button" className="cg-telao-botao" onClick={() => registrar('visitante')}>
            Simular um PIX
          </button>
          <p className="cg-telao-nota">
            Demonstração com {TOTAL_DE_PEDACOS} pedaços de R$ 20. Na festa de vocês, o valor e o tamanho da gravata são escolha de vocês.
          </p>
        </div>
      </div>
      <p className="cg-sr" role="status">
        {aviso}
      </p>
    </section>
  );
}
