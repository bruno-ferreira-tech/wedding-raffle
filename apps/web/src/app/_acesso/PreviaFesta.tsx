'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import estilo from './acesso.module.css';

/*
 * Prévia da festa ao lado do formulário (referência 6 do 21st.dev: o produto funcionando ao lado).
 * É o telão da festa em miniatura: nome do casal, a gravata (foto real) encolhendo,
 * o total e os últimos PIX. Usa o valor e o tamanho que o casal escolhe no formulário.
 */

const CONVIDADOS = ['Tia Beatriz', 'Primo Felipe', 'Madrinha Júlia', 'Seu Antônio', 'Vó Nair', 'Carol', 'Padrinho Lucas'];
const INTERVALO = 2600;

type Compra = { id: number; nome: string; pedacos: number };

const real = (reais: number) =>
  reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export function PreviaFesta({ casal, valor, tamanho }: { casal?: string; valor: number; tamanho: number }) {
  const inicial = Math.round(tamanho * 0.22);
  const [vendidos, setVendidos] = useState(inicial);
  const [compras, setCompras] = useState<Compra[]>([
    { id: 2, nome: 'Padrinho Lucas', pedacos: 2 },
    { id: 1, nome: 'Tia Beatriz', pedacos: 3 },
  ]);
  const proximo = useRef(3);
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
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const pedacos = 1 + Math.floor(Math.random() * 3);
      const atual = vendidosAgora.current;
      const novo = atual + pedacos >= tamanho ? Math.round(tamanho * 0.22) : atual + pedacos;
      vendidosAgora.current = novo;
      setVendidos(novo);
      const nome = CONVIDADOS[Math.floor(Math.random() * CONVIDADOS.length)];
      setCompras((lista) => [{ id: proximo.current++, nome, pedacos }, ...lista].slice(0, 3));
    }, INTERVALO);
    return () => window.clearInterval(id);
  }, [tamanho]);

  const resta = Math.max(0, 1 - vendidos / tamanho);
  const nome = casal?.trim() || 'Marina e Bruno';

  return (
    <figure className={estilo.previa} aria-label="Prévia do telão da festa de vocês">
      <div className={estilo.tela}>
        <div className={estilo.telaTopo}>
          <span>{nome}</span>
          <span className={estilo.aoVivo}>ao vivo</span>
        </div>

        {/* A gravata deitada, encolhendo pela ponta a cada pedaço vendido */}
        <div className={estilo.telaGravata} aria-hidden="true">
          <div className={estilo.telaGravataSombra}>
            <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="10vw" className={estilo.telaGravataFoto} />
          </div>
          <div className={estilo.telaGravataResta} style={{ clipPath: `inset(0 ${((1 - resta) * 86).toFixed(2)}% 0 0)` }}>
            <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="10vw" className={estilo.telaGravataFoto} />
          </div>
        </div>

        <div className={estilo.telaNumeros}>
          <div>
            <p className={estilo.telaRotulo}>Arrecadado na festa</p>
            <p className={estilo.telaTotal}>{real(vendidos * valor)}</p>
          </div>
          <p className={estilo.telaContagem}>
            {vendidos.toLocaleString('pt-BR')} de {tamanho.toLocaleString('pt-BR')} pedaços
          </p>
        </div>

        <ul className={estilo.telaCompras}>
          {compras.map((c) => (
            <li key={c.id}>
              <span>{c.nome}</span>
              <span className={estilo.telaQtd}>
                {c.pedacos} {c.pedacos === 1 ? 'pedaço' : 'pedaços'}
              </span>
              <span className={estilo.telaValor}>{real(c.pedacos * valor)}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className={estilo.previaLegenda}>
        É isto que os convidados veem no telão da festa. Se todos os pedaços forem vendidos, entram{' '}
        <strong>{real(tamanho * valor)}</strong>.
      </figcaption>
    </figure>
  );
}
