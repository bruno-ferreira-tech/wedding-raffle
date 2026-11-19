'use client';

import Image from 'next/image';
import Link from 'next/link';
import { gsap } from 'gsap';
import { useCallback, useEffect, useRef, useState } from 'react';
import estilo from './abertura-mesa.module.css';

/*
 * Abertura "mesa da festa". Especificação: apps/web/guia/especificacao.md.
 * Material: apps/web/guia/material.md (imagens geradas no Gemini, recortadas por guia/recortar.py).
 * Camadas, de trás para a frente: fundo, véu de leitura, sombra de contato, mesa, hotspot,
 * pedaços que caem, frente, grão. Cada camada tem uma caixa de fora (cursor e rolagem,
 * escrita pelo laço de quadros) e uma de dentro (entrada, GSAP), para as duas não brigarem.
 */

// O casal escolhe quanto vale cada pedaço; o seletor do painel mostra isso na festa de exemplo.
const VALORES = [10, 20, 50] as const;
const VALOR_INICIAL = 20;
const TOTAL_DE_NUMEROS = 200;
const VENDIDOS_NA_ENTRADA = 112;
export const MAX_PEDACOS_NO_AR = 3;

/*
 * Pose da gravata sobre a mesa, em frações da imagem da mesa. A gravata.webp é reta e vista de
 * cima; para deitar na toalha ela gira e é achatada na vertical (a perspectiva da mesa).
 * Cada corte tira um trecho da ponta; depois de CORTES_POR_GRAVATA cortes, entra uma gravata nova.
 */
export const GRAVATA = { cx: 0.405, cy: 0.445, comprimento: 0.55, proporcao: 453 / 2169, giro: 34, achatar: 0.68 };
const MESA_PROPORCAO = 1410 / 1458;
export const TRECHO = 0.07;
export const CORTES_POR_GRAVATA = 7;

/** Ponto do eixo da gravata (t = 0 no nó, 1 na ponta) em % da largura e da altura da mesa. */
export function pontoNaGravata(t: number) {
  const d = (t - 0.5) * GRAVATA.comprimento;
  const rad = (GRAVATA.giro * Math.PI) / 180;
  return {
    x: (GRAVATA.cx - Math.sin(rad) * d) * 100,
    y: (GRAVATA.cy + (Math.cos(rad) * d * GRAVATA.achatar) / MESA_PROPORCAO) * 100,
  };
}

const real = (reais: number) =>
  reais.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Símbolo da marca (opção 4 do estudo): gravata em faixas picotadas, como canhotos picotados. */
export function SimboloFaixas({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 40" className={className} aria-hidden="true">
      <path d="M7 1h10l-1.6 5H8.6z" fill="var(--cg-ouro)" />
      <path d="M8.4 7.2h7.2l1.1 5.3H7.3z" fill="currentColor" />
      <path d="M7.1 14h9.8l1.2 6.2H5.9z" fill="currentColor" />
      <path d="M5.7 21.7h12.6l1 5.9H4.7z" fill="currentColor" />
      <path d="M4.6 29.1h14.8L12 39z" fill="currentColor" />
      <path d="M4.6 29.1h14.8l-2.5 3.3H7.1z" fill="var(--cg-ouro)" />
      <g stroke="currentColor" strokeWidth="0.7" strokeDasharray="1 0.9" opacity="0.7">
        <path d="M7.9 6.6h8.2M6.9 13.25h10.2M5.4 20.95h13.2M4.2 28.35h15.6" />
      </g>
    </svg>
  );
}

type Pedaco = { id: number; giro: number; desvio: number; de: number; ate: number };

export function AberturaMesa() {
  const secao = useRef<HTMLElement>(null);
  const fundo = useRef<HTMLDivElement>(null);
  const mesa = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLDivElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const frente = useRef<HTMLDivElement>(null);
  const veuFinal = useRef<HTMLDivElement>(null);
  const grao = useRef<HTMLDivElement>(null);
  const mesaCarregada = useRef<() => void>(() => {});

  const [vendidos, setVendidos] = useState(0);
  const [valor, setValor] = useState<number>(VALOR_INICIAL);
  const valorAgora = useRef<number>(VALOR_INICIAL);
  const [relogio, setRelogio] = useState('23:10');
  const [pedacos, setPedacos] = useState<Pedaco[]>([]);
  const [estouros, setEstouros] = useState<{ id: number; reais: number }[]>([]);
  const [piscando, setPiscando] = useState(0);
  const [hotspotParado, setHotspotParado] = useState(false);
  const [cortes, setCortes] = useState(0);
  const [tesouraFechou, setTesouraFechou] = useState(0);
  const cortesAgora = useRef(0);
  const [anuncio, setAnuncio] = useState('');
  const proximoId = useRef(0);
  const entradaFeita = useRef(false);

  // Contadores em ref: os atualizadores de estado não podem ter efeitos colaterais
  // (o React os chama duas vezes em desenvolvimento).
  const noAr = useRef(0);
  const vendidosAgora = useRef(0);
  useEffect(() => {
    vendidosAgora.current = vendidos;
  }, [vendidos]);
  useEffect(() => {
    valorAgora.current = valor;
  }, [valor]);

  const cortar = useCallback(() => {
    if (noAr.current >= MAX_PEDACOS_NO_AR) return;
    noAr.current += 1;
    const id = ++proximoId.current;
    const novo = Math.min(TOTAL_DE_NUMEROS, vendidosAgora.current + 1);
    vendidosAgora.current = novo;
    setVendidos(novo);
    setAnuncio(`Pedaço cortado. ${novo} de ${TOTAL_DE_NUMEROS} pedaços, ${real(novo * valorAgora.current)} no PIX.`);
    setEstouros((e) => [...e, { id, reais: valorAgora.current }]);
    // A gravata perde um trecho da ponta; quando chega perto do nó, entra uma nova.
    const total = cortesAgora.current + 1;
    const naGravata = ((total - 1) % CORTES_POR_GRAVATA) + 1;
    const de = 1 - naGravata * TRECHO;
    const ate = 1 - (naGravata - 1) * TRECHO;
    cortesAgora.current = total;
    setCortes(total);
    setTesouraFechou((n) => n + 1);
    setPedacos((atuais) => [
      ...atuais,
      { id, giro: 24 + Math.random() * 18, desvio: -14 + Math.random() * 28, de, ate },
    ]);
    setHotspotParado(true);
    window.setTimeout(() => setHotspotParado(false), 1200);
  }, []);

  const pedacoCaiu = useCallback((id: number) => {
    noAr.current = Math.max(0, noAr.current - 1);
    setPedacos((ps) => ps.filter((x) => x.id !== id));
  }, []);

  // Relógio da festa de exemplo: anda em tempo real a partir de 23:10.
  useEffect(() => {
    const inicio = Date.now();
    const id = window.setInterval(() => {
      const minutos = 23 * 60 + 10 + Math.floor((Date.now() - inicio) / 60000);
      setRelogio(`${String(Math.floor(minutos / 60) % 24).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`);
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  // Compras simuladas da festa de exemplo, a cada 7 a 11 s depois da entrada.
  useEffect(() => {
    let id = 0;
    const agendar = () => {
      id = window.setTimeout(() => {
        if (entradaFeita.current) {
          setVendidos((v) => Math.min(TOTAL_DE_NUMEROS, v + 1));
          setPiscando((p) => p + 1);
        }
        agendar();
      }, 7000 + Math.random() * 4000);
    };
    agendar();
    return () => window.clearTimeout(id);
  }, []);

  // Grão: um ladrilho de ruído gerado uma vez.
  useEffect(() => {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 160;
    const ctx = tela.getContext('2d');
    if (!ctx || !grao.current) return;
    const dados = ctx.createImageData(160, 160);
    for (let i = 0; i < dados.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 255;
      dados.data[i] = dados.data[i + 1] = dados.data[i + 2] = v;
      dados.data[i + 3] = 255;
    }
    ctx.putImageData(dados, 0, 0);
    grao.current.style.backgroundImage = `url(${tela.toDataURL()})`;
  }, []);

  // Entrada em camadas.
  useEffect(() => {
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const raiz = secao.current;
    if (!raiz) return;
    const q = (sel: string) => raiz.querySelectorAll<HTMLElement>(`[data-entra="${sel}"]`);
    const contar = () => {
      const obj = { v: 0 };
      return gsap.to(obj, {
        v: VENDIDOS_NA_ENTRADA,
        duration: 1.6,
        ease: 'power2.out',
        onUpdate: () => setVendidos(Math.round(obj.v)),
        onComplete: () => {
          entradaFeita.current = true;
        },
      });
    };

    if (reduzido) {
      setVendidos(VENDIDOS_NA_ENTRADA);
      entradaFeita.current = true;
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(q('fundo'), { opacity: 0, scale: 1.1 });
      gsap.set(q('mesa'), { opacity: 0, yPercent: 6 });
      gsap.set(q('frente'), { opacity: 0, y: 80 });
      gsap.set(q('linha'), { yPercent: 110 });
      gsap.set(q('apoio'), { opacity: 0, y: 12 });
      gsap.set(q('interface'), { opacity: 0 });
      gsap.set(q('hotspot'), { opacity: 0 });
    }, raiz);

    let cancelado = false;
    const imagem = new Promise<void>((resolve) => {
      mesaCarregada.current = resolve;
    });
    const espera = Promise.race([
      Promise.all([imagem, document.fonts.ready]),
      new Promise((r) => window.setTimeout(r, 2500)),
    ]);
    espera.then(() => {
      if (cancelado) return;
      ctx.add(() => {
        gsap
          .timeline({ defaults: { ease: 'expo.out' } })
          .to(q('fundo'), { opacity: 1, scale: 1, duration: 1.4, ease: 'power2.out' }, 0)
          .to(q('mesa'), { opacity: 1, yPercent: 0, duration: 1.6 }, 0.2)
          .to(q('frente'), { opacity: 1, y: 0, duration: 1.4 }, 0.5)
          .to(q('linha'), { yPercent: 0, duration: 1.1, stagger: 0.09 }, 0.7)
          .to(q('apoio'), { opacity: 1, y: 0, duration: 0.8 }, 0.95)
          .to(q('interface'), { opacity: 1, duration: 0.6 }, 1.1)
          .add(contar(), 1.1)
          .to(q('hotspot'), { opacity: 1, duration: 0.4 }, 2.0);
      });
    });
    return () => {
      cancelado = true;
      ctx.revert();
    };
  }, []);

  // Cursor e saída na rolagem, por quadro. Só transform e opacity.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let alvoX = 0;
    let alvoY = 0;
    let mx = 0;
    let my = 0;
    let p = 0;
    let chave = '';
    let quadro = 0;
    const aoMover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      alvoX = (e.clientX / window.innerWidth) * 2 - 1;
      alvoY = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const laco = () => {
      const s = secao.current;
      if (s) {
        mx += (alvoX - mx) * 0.06;
        my += (alvoY - my) * 0.06;
        const caixa = s.getBoundingClientRect();
        const curso = Math.max(1, s.offsetHeight - window.innerHeight);
        const alvoP = Math.min(1, Math.max(0, -caixa.top / curso));
        p += (alvoP - p) * 0.16;
        const A = window.innerHeight;
        const nova = `${mx.toFixed(3)}|${my.toFixed(3)}|${p.toFixed(3)}|${A}`;
        if (nova !== chave) {
          chave = nova;
          const camada = (el: HTMLElement | null, prof: number, saida: number) => {
            if (el) el.style.transform = `translate3d(${(-mx * 24 * prof).toFixed(1)}px, ${(-my * 12 * prof - p * saida * A).toFixed(1)}px, 0)`;
          };
          camada(fundo.current, 0.08, 0.1);
          camada(mesa.current, 0.35, 0.35);
          camada(frente.current, 1, 1.1);
          if (texto.current) {
            texto.current.style.transform = `translate3d(0, ${(-p * 0.5 * A).toFixed(1)}px, 0)`;
            texto.current.style.opacity = String(1 - suave(0, 0.35, p));
          }
          if (painel.current) painel.current.style.opacity = String(1 - suave(0, 0.25, p));
          if (veuFinal.current) veuFinal.current.style.opacity = String(suave(0.6, 1, p));
        }
      }
      quadro = requestAnimationFrame(laco);
    };
    window.addEventListener('pointermove', aoMover, { passive: true });
    quadro = requestAnimationFrame(laco);
    return () => {
      window.removeEventListener('pointermove', aoMover);
      cancelAnimationFrame(quadro);
    };
  }, []);

  const geracao = cortes === 0 ? 0 : Math.floor((cortes - 1) / CORTES_POR_GRAVATA);
  const cortesNaGravata = cortes === 0 ? 0 : ((cortes - 1) % CORTES_POR_GRAVATA) + 1;
  const proximoCorte = pontoNaGravata(
    1 - ((cortesNaGravata === CORTES_POR_GRAVATA ? 0 : cortesNaGravata) + 1) * TRECHO,
  );
  const poseGravata = {
    left: `${GRAVATA.cx * 100}%`,
    top: `${GRAVATA.cy * 100}%`,
    width: `${GRAVATA.comprimento * GRAVATA.proporcao * 100}%`,
    transform: `translate(-50%, -50%) scaleY(${GRAVATA.achatar}) rotate(${GRAVATA.giro}deg)`,
  };

  return (
    <section ref={secao} className={estilo.secao} aria-labelledby="abertura-mesa-titulo">
      <div className={estilo.palco}>
        {/* 1. Fundo */}
        <div ref={fundo} className={estilo.camada}>
          <div className={estilo.fundo} data-entra="fundo">
            <Image src="/landing/fundo.webp" alt="" fill priority sizes="100vw" className={estilo.fundoImagem} />
          </div>
        </div>

        {/* 2. Véu de leitura, parado */}
        <div className={estilo.veuLeitura} aria-hidden="true" />

        {/* 3 a 6. Mesa, sombra de contato, hotspot e pedaços */}
        <div ref={mesa} className={estilo.mesaCaixa}>
          <div className={estilo.mesa} data-entra="mesa" onClick={cortar}>
            <div className={estilo.sombraContato} aria-hidden="true" />
            <Image
              src="/landing/mesa-limpa.webp"
              alt="Mesa de festa de casamento com uma gravata azul marinho e uma tesoura dourada no meio do corte."
              width={1458}
              height={1410}
              priority
              sizes="(max-width: 64rem) 125vw, 60vw"
              className={estilo.mesaImagem}
              onLoad={() => mesaCarregada.current()}
            />

            {/* A gravata, em camada própria: cada corte tira um trecho da ponta */}
            <span className={estilo.gravata} style={poseGravata} key={`gravata-${geracao}`} data-nova={geracao > 0 ? '' : undefined}>
              <Image
                src="/landing/gravata.webp"
                alt=""
                width={453}
                height={2169}
                sizes="12vw"
                className={estilo.gravataImagem}
                style={{ clipPath: `inset(0 0 ${(cortesNaGravata * TRECHO * 100).toFixed(2)}% 0)` }}
                draggable={false}
              />
            </span>

            {pedacos.map((pedaco) => {
              const centro = pontoNaGravata((pedaco.de + pedaco.ate) / 2);
              return (
                <span
                  key={pedaco.id}
                  className={estilo.pedaco}
                  style={{
                    ['--giro' as string]: `${pedaco.giro}deg`,
                    ['--desvio' as string]: `${pedaco.desvio}px`,
                    transformOrigin: `${centro.x}% ${centro.y}%`,
                  }}
                  onAnimationEnd={() => pedacoCaiu(pedaco.id)}
                >
                  <span className={estilo.gravata} style={poseGravata}>
                    <Image
                      src="/landing/gravata.webp"
                      alt=""
                      width={453}
                      height={2169}
                      sizes="12vw"
                      className={estilo.gravataImagem}
                      style={{
                        clipPath: `inset(${(pedaco.de * 100).toFixed(2)}% 0 ${((1 - pedaco.ate) * 100).toFixed(2)}% 0)`,
                      }}
                      draggable={false}
                    />
                  </span>
                </span>
              );
            })}

            {/* A tesoura espera no próximo corte e fecha a cada clique */}
            <span className={estilo.tesoura} style={{ left: `${proximoCorte.x}%`, top: `${proximoCorte.y}%` }}>
              <Image
                key={tesouraFechou}
                src="/landing/tesoura.webp"
                alt=""
                width={562}
                height={1300}
                sizes="20vw"
                className={estilo.tesouraImagem}
                data-fecha={tesouraFechou > 0 ? '' : undefined}
                draggable={false}
              />
            </span>

            <button
              type="button"
              className={estilo.hotspot}
              style={{ left: `${proximoCorte.x}%`, top: `${proximoCorte.y}%` }}
              data-parado={hotspotParado ? '' : undefined}
              data-entra="hotspot"
              aria-label="Cortar um pedaço da gravata"
              onClick={(e) => {
                e.stopPropagation();
                cortar();
              }}
            />
          </div>
        </div>

        {/* Frente: a rosa desfocada, mais perto da câmera */}
        <div ref={frente} className={estilo.frenteCaixa} aria-hidden="true">
          <div className={estilo.rosa} data-entra="frente">
            <Image src="/landing/rosa.webp" alt="" width={467} height={424} sizes="20vw" className={estilo.rosaImagem} />
          </div>
        </div>

        {/* 7. Barra, painel e texto */}
        <header className={estilo.barra} data-entra="interface">
          <Link href="/" className={estilo.marca} aria-label="Corta-Gravata, página inicial">
            <SimboloFaixas className={estilo.simbolo} />
            <span>Corta-Gravata</span>
          </Link>
          <nav className={estilo.nav} aria-label="Seções da página">
            <a href="#como-funciona" className={estilo.navOpcional}>
              Como funciona
            </a>
            <a href="#simulador" className={estilo.navOpcional}>
              Simulador
            </a>
            <Link href="/login" className={estilo.entrar}>
              Entrar
            </Link>
          </nav>
        </header>

        <div ref={painel} className={estilo.painel} data-entra="interface" aria-label="Festa de exemplo">
          <p className={estilo.painelLinha}>
            <span className={estilo.aoVivo} aria-hidden="true" />
            Ao vivo<span className={estilo.painelExtra}> · Sábado</span> · {relogio}
          </p>
          <p className={estilo.painelLinha} key={piscando} data-pisca={piscando > 0 ? '' : undefined}>
            {vendidos} de {TOTAL_DE_NUMEROS}
            <span className={estilo.painelExtra}> pedaços</span> · {real(vendidos * valor)}
            <span className={estilo.painelExtra}> no PIX</span>
          </p>
          {estouros.map((e) => (
            <span
              key={e.id}
              className={estilo.estouro}
              aria-hidden="true"
              onAnimationEnd={() => setEstouros((es) => es.filter((x) => x.id !== e.id))}
            >
              + {real(e.reais)}
            </span>
          ))}
          <div className={estilo.valores} role="group" aria-label="Valor de cada pedaço">
            <span className={estilo.valoresRotulo}>Cada pedaço</span>
            {VALORES.map((v) => (
              <button
                key={v}
                type="button"
                className={estilo.valor}
                aria-pressed={valor === v}
                onClick={() => setValor(v)}
              >
                {real(v)}
              </button>
            ))}
          </div>
        </div>
        <p className={estilo.somenteLeitor} aria-live="polite">
          {anuncio}
        </p>

        <div ref={texto} className={estilo.textoCaixa}>
          <div className={estilo.texto}>
            <h1 id="abertura-mesa-titulo" className={estilo.titulo}>
              {['A gravata', 'do noivo paga', 'a lua de mel.'].map((linha) => (
                <span key={linha} className={estilo.linhaMascara}>
                  <span className={estilo.linha} data-entra="linha">
                    {linha}
                  </span>
                </span>
              ))}
            </h1>
            <p className={estilo.apoio} data-entra="apoio">
              Vocês escolhem quanto vale cada pedaço. Os convidados pagam no PIX e o dinheiro cai direto na conta
              de vocês.
            </p>
            <div className={estilo.acoes} data-entra="interface">
              <Link href="/cadastro" className={estilo.botao}>
                Criar a gravata de vocês
              </Link>
              <a href="#simulador" className={estilo.secundario}>
                Simular quanto vocês arrecadam <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>

        <div ref={veuFinal} className={estilo.veuFinal} aria-hidden="true" />
        <div ref={grao} className={estilo.grao} aria-hidden="true" />
      </div>
    </section>
  );
}
