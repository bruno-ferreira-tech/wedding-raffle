'use client';

import { useEffect, useRef, useState } from 'react';
import { Casal, Ornamento } from '../_convite/Convite';
import estilo from './acesso.module.css';

/*
 * Prévia da festa ao lado do formulário: o telão em miniatura, na mesma linguagem do telão de
 * verdade (guia/telas/telao-tipografico.md). Seda com listras douradas, o total em Bodoni e, a
 * cada PIX simulado, a faixa de papel de convite cruzando a tela com o nome de quem cortou.
 * Usa o valor e o tamanho que o casal escolhe no formulário.
 */

const CONVIDADOS = ['Tia Beatriz', 'Primo Felipe', 'Madrinha Júlia', 'Seu Antônio', 'Vó Nair', 'Carol', 'Padrinho Lucas'];
const INTERVALO = 3200;
const FAIXA_MS = 2000;

type Compra = { id: number; nome: string; pedacos: number };

const real = (reais: number) =>
  reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function PreviaFesta({ casal, valor, tamanho }: { casal?: string; valor: number; tamanho: number }) {
  const inicial = Math.round(tamanho * 0.22);
  const [vendidos, setVendidos] = useState(inicial);
  const [faixa, setFaixa] = useState<Compra | null>(null);
  const proximo = useRef(1);
  const vendidosAgora = useRef(inicial);

  // Novo tamanho: a festa de exemplo recomeça com 22% vendido
  useEffect(() => {
    const v = Math.round(tamanho * 0.22);
    vendidosAgora.current = v;
    setVendidos(v);
  }, [tamanho]);

  // PIX simulados chegando, devagar; parados com movimento reduzido
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let some = 0;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const pedacos = 1 + Math.floor(Math.random() * 3);
      const atual = vendidosAgora.current;
      const novo = atual + pedacos >= tamanho ? Math.round(tamanho * 0.22) : atual + pedacos;
      vendidosAgora.current = novo;
      setVendidos(novo);
      const nome = CONVIDADOS[Math.floor(Math.random() * CONVIDADOS.length)];
      setFaixa({ id: proximo.current++, nome, pedacos });
      window.clearTimeout(some);
      some = window.setTimeout(() => setFaixa(null), FAIXA_MS);
    }, INTERVALO);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(some);
    };
  }, [tamanho]);

  const nome = casal?.trim() || 'Marina & Bruno';

  return (
    <figure className={estilo.previa} aria-label="Prévia do telão da festa de vocês">
      <div className={estilo.tela} data-destaque={faixa ? '' : undefined}>
        <div className={estilo.telaTopo}>
          <span>
            <Casal nomes={nome} />
          </span>
          <span className={estilo.aoVivo}>Vendas abertas</span>
        </div>

        <div className={estilo.telaCentro}>
          <p className={estilo.telaRotulo}>arrecadado no corte da gravata</p>
          <p className={estilo.telaTotal}>{real(vendidos * valor)}</p>
          <Ornamento largura={110} />
          <p className={estilo.telaContagem}>
            {vendidos.toLocaleString('pt-BR')} de {tamanho.toLocaleString('pt-BR')} pedaços cortados
          </p>
        </div>

        {/* A faixa de convite que cruza o telão a cada PIX */}
        {faixa ? (
          <div key={faixa.id} className={estilo.telaFaixa} aria-hidden="true">
            <p className={estilo.telaFaixaRotulo}>acabou de cortar a gravata</p>
            <p className={estilo.telaFaixaNome}>{faixa.nome}</p>
            <p className={estilo.telaFaixaApoio}>
              {faixa.pedacos} {faixa.pedacos === 1 ? 'pedaço' : 'pedaços'} · <b>{real(faixa.pedacos * valor)}</b>
            </p>
          </div>
        ) : null}
      </div>
      <figcaption className={estilo.previaLegenda}>
        É isto que os convidados veem no telão da festa. Se todos os pedaços forem vendidos, entram{' '}
        <strong>{real(tamanho * valor)}</strong>.
      </figcaption>
    </figure>
  );
}
