'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/*
 * A gravata é a cartela: 12 faixas picotadas e numeradas.
 * Cortar sempre leva a faixa de baixo, como no corta-gravata de verdade.
 *
 * Referência do objeto: gravata de seda repp de verdade (ver apps/web/referencia/tokens.md).
 * Lâmina estreita no nó e larga perto da ponta, superfície abaulada para a luz correr,
 * nó com volume próprio e listra no sentido contrário, sombra de contato suave.
 */

export const FAIXAS = 12;

const TOPO_LAMINA = 3.5;
const INICIO_PONTA = -3.3;
const PONTA = -4.1;
const TOPO_NO = 4.3;
const ALTURA_FAIXA = (TOPO_LAMINA - PONTA) / FAIXAS;
const LARGURA_NO_COLO = 0.3;
const LARGURA_MAXIMA = 0.8;
const ESCALA_X = 1.3;
// Sobe o conjunto para sobrar chão para o controle de corte abaixo da ponta
const DESLOCAMENTO_Y = 0.35;
const ALTURA_VISIVEL = 10.4;
const COLUNAS = 14;

// Retângulo de textura em unidades do mundo
const TEX_MIN_X = -1;
const TEX_LARGURA = 2;
const TEX_MIN_Y = -4.4;
const TEX_ALTURA = 9.6;
const TEX_PX_POR_UNIDADE = 384;

const COR = {
  cobalto: '#1d3fcf',
  cobaltoEscuro: '#13298f',
  cobaltoClaro: '#c9d3ff',
  champanhe: '#d9b878',
  papel: '#f3f1ec',
};

function meiaLargura(y: number): number {
  if (y >= INICIO_PONTA) {
    const t = Math.max(0, (TOPO_LAMINA - y) / (TOPO_LAMINA - INICIO_PONTA));
    // A lâmina segura a largura perto do nó e abre mais para baixo
    return LARGURA_NO_COLO + Math.pow(t, 1.2) * (LARGURA_MAXIMA - LARGURA_NO_COLO);
  }
  const t = (y - PONTA) / (INICIO_PONTA - PONTA);
  return Math.max(0, LARGURA_MAXIMA * t);
}

function faixaLimites(indiceDeBaixo: number) {
  const base = PONTA + indiceDeBaixo * ALTURA_FAIXA;
  return { base, topo: base + ALTURA_FAIXA, centro: base + ALTURA_FAIXA / 2 };
}

type Linha = { y: number; meia: number };

/*
 * Tira de tecido: uma malha em grade, abaulada no eixo x.
 * É o abaulado que faz a luz variar pela largura e a seda parecer seda.
 */
function geometriaDeTira(
  linhas: Linha[],
  origemY: number,
  abaulado: number,
  espelharListra = false,
): THREE.BufferGeometry {
  const posicoes: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  linhas.forEach(({ y, meia }) => {
    for (let i = 0; i <= COLUNAS; i++) {
      const u = -1 + (2 * i) / COLUNAS;
      const x = u * meia;
      const z = abaulado * (1 - u * u) * (meia / LARGURA_MAXIMA);
      posicoes.push(x, y - origemY, z);
      const tx = (x - TEX_MIN_X) / TEX_LARGURA;
      uvs.push(espelharListra ? 1 - tx : tx, (y - TEX_MIN_Y) / TEX_ALTURA);
    }
  });

  const porLinha = COLUNAS + 1;
  for (let r = 0; r < linhas.length - 1; r++) {
    for (let i = 0; i < COLUNAS; i++) {
      const a = r * porLinha + i;
      const b = a + 1;
      const c = a + porLinha;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function geometriaDaFaixa(topo: number, base: number, centro: number): THREE.BufferGeometry {
  const ys = [topo];
  if (topo > INICIO_PONTA && base < INICIO_PONTA) ys.push(INICIO_PONTA);
  ys.push(base);
  return geometriaDeTira(
    ys.map((y) => ({ y, meia: meiaLargura(y) })),
    centro,
    0.11,
  );
}

function geometriaDoNo(): THREE.BufferGeometry {
  const base = TOPO_LAMINA - 0.08;
  const passos = 6;
  const linhas: Linha[] = [];
  for (let p = passos; p >= 0; p--) {
    const t = p / passos;
    linhas.push({
      y: base + t * (TOPO_NO - base),
      // Nó mais largo em cima, com os ombros arredondados
      meia: 0.33 + 0.15 * Math.pow(t, 0.8) - 0.03 * Math.pow(t, 6),
    });
  }
  return geometriaDeTira(linhas, 0, 0.5, true);
}

// As duas pernas que sobem para o colarinho e saem pela borda de cima
function geometriaDaAlca(lado: 1 | -1): THREE.BufferGeometry {
  const y0 = TOPO_NO - 0.2;
  const y1 = TOPO_NO + 1.9;
  const pontos = [
    [lado * 0.08, y0],
    [lado * 0.44, y0],
    [lado * 1.35, y1],
    [lado * 1.85, y1],
  ];
  const posicoes: number[] = [];
  const uvs: number[] = [];
  for (const [x, y] of pontos) {
    posicoes.push(x, y, 0);
    uvs.push((x * 0.5 - TEX_MIN_X) / TEX_LARGURA, (y - 1.2 - TEX_MIN_Y) / TEX_ALTURA);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(lado === 1 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

function desenharSeda(canvas: HTMLCanvasElement, familia: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  const u = TEX_PX_POR_UNIDADE;
  const pxY = (y: number) => ((TEX_MIN_Y + TEX_ALTURA - y) / TEX_ALTURA) * ch;
  const pxX = (x: number) => ((x - TEX_MIN_X) / TEX_LARGURA) * cw;

  ctx.fillStyle = COR.cobalto;
  ctx.fillRect(0, 0, cw, ch);

  const alcance = ch * 1.5;

  // Trama da sarja: fios finos no sentido contrário ao da listra
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let k = -alcance; k < alcance; k += 5) ctx.fillRect(k, -alcance, 1.5, alcance * 2);
  ctx.restore();

  // Listra repp: uma faixa marinho discreta e dois filetes champanhe
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(-Math.PI / 4);
  const periodo = 0.62 * u;
  for (let k = -alcance; k < alcance; k += periodo) {
    ctx.fillStyle = 'rgba(19, 41, 143, 0.6)';
    ctx.fillRect(k, -alcance, 0.1 * u, alcance * 2);
    ctx.fillStyle = COR.champanhe;
    ctx.fillRect(k + 0.135 * u, -alcance, 0.022 * u, alcance * 2);
    ctx.fillRect(k + 0.18 * u, -alcance, 0.01 * u, alcance * 2);
  }
  ctx.restore();

  // Picote entre as faixas, como o canhoto de uma rifa
  ctx.save();
  ctx.setLineDash([0.02 * u, 0.02 * u]);
  ctx.lineWidth = 0.008 * u;
  ctx.strokeStyle = 'rgba(243, 241, 236, 0.75)';
  for (let b = 1; b < FAIXAS; b++) {
    const y = pxY(PONTA + b * ALTURA_FAIXA);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
  }
  ctx.restore();

  // Número de cada faixa, bordado direto na seda: a listra abre espaço para ele
  // A gravata é esticada em x pela cena; o texto é comprimido aqui para não deformar
  const corpo = 0.24 * u;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${corpo}px ${familia}`;
  for (let b = 0; b < FAIXAS; b++) {
    const { centro } = faixaLimites(b);
    const texto = String(b + 1).padStart(4, '0');
    ctx.save();
    ctx.translate(pxX(0), pxY(b === 0 ? centro + 0.14 : centro));
    ctx.scale(1 / ESCALA_X, 1);
    const largura = ctx.measureText(texto).width + 0.1 * u;
    const altura = corpo * 1.25;
    ctx.fillStyle = COR.cobalto;
    ctx.beginPath();
    ctx.roundRect(-largura / 2, -altura / 2, largura, altura, altura / 2);
    ctx.fill();
    ctx.fillStyle = COR.champanhe;
    ctx.fillText(texto, 0, corpo * 0.06);
    ctx.restore();
  }
}

type Faixa = {
  malha: THREE.Mesh | null;
  cortada: boolean;
  t: number;
  vx: number;
  vr: number;
  erguida: number;
};

export type GravataHandle = {
  cortar: () => number | null;
  costurar: () => void;
};

type Props = {
  onCorte: (numero: number) => void;
  onCostura: () => void;
  className?: string;
};

export const GravataScene = forwardRef<GravataHandle, Props>(function GravataScene(
  { onCorte, onCostura, className },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const faixasRef = useRef<Faixa[]>(
    Array.from({ length: FAIXAS }, () => ({
      malha: null,
      cortada: false,
      t: 0,
      vx: 0,
      vr: 0,
      erguida: 0,
    })),
  );
  const reduzidoRef = useRef(false);
  // Tranco do corte: velocidade angular somada ao balanço da gravata
  const trancoRef = useRef(0);
  const onCorteRef = useRef(onCorte);
  const onCosturaRef = useRef(onCostura);
  onCorteRef.current = onCorte;
  onCosturaRef.current = onCostura;

  const cortar = (): number | null => {
    const faixas = faixasRef.current;
    const indice = faixas.findIndex((f) => !f.cortada);
    if (indice === -1) return null;
    const f = faixas[indice];
    f.cortada = true;
    f.t = 0;
    f.vx = (Math.random() - 0.5) * 1.2;
    f.vr = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 1.5);
    if (f.malha && reduzidoRef.current) f.malha.visible = false;
    trancoRef.current += f.vr > 0 ? 0.5 : -0.5;
    onCorteRef.current(indice + 1);
    return indice + 1;
  };

  const costurar = () => {
    faixasRef.current.forEach((f, b) => {
      f.cortada = false;
      f.t = 0;
      f.erguida = 0;
      if (f.malha) {
        f.malha.visible = true;
        f.malha.position.set(0, faixaLimites(b).centro, 0);
        f.malha.rotation.set(0, 0, 0);
      }
    });
    onCosturaRef.current();
  };

  useImperativeHandle(ref, () => ({ cortar, costurar }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const faixasDaCena = faixasRef.current;
    reduzidoRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }
    if (!renderer.getContext()) return;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, ALTURA_VISIVEL / 2 / Math.tan(THREE.MathUtils.degToRad(15)));

    // Ambiente de estúdio: dá à seda um reflexo largo e macio
    const pmrem = new THREE.PMREMGenerator(renderer);
    const sala = new RoomEnvironment();
    const ambiente = pmrem.fromScene(sala, 0.04);
    cena.environment = ambiente.texture;
    cena.environmentIntensity = 0.3;

    // Luz chave alta e quase frontal: sombra curta, perto do objeto
    cena.add(new THREE.HemisphereLight(0xffffff, 0xe9e6df, 0.45));
    const chave = new THREE.DirectionalLight(0xfff6e8, 1.5);
    chave.position.set(-2.6, 5, 11);
    chave.castShadow = true;
    chave.shadow.mapSize.set(2048, 2048);
    chave.shadow.camera.left = -7;
    chave.shadow.camera.right = 7;
    chave.shadow.camera.top = 8;
    chave.shadow.camera.bottom = -8;
    chave.shadow.radius = 9;
    chave.shadow.bias = -0.0005;
    cena.add(chave);
    const recorte = new THREE.DirectionalLight(0xc9d3ff, 0.7);
    recorte.position.set(5, -2, 4);
    cena.add(recorte);

    const parede = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 40),
      new THREE.ShadowMaterial({ opacity: 0.3, color: 0x1b2040 }),
    );
    parede.position.z = -0.45;
    parede.receiveShadow = true;
    cena.add(parede);

    // Textura de seda desenhada em canvas
    const tela = document.createElement('canvas');
    tela.width = TEX_LARGURA * TEX_PX_POR_UNIDADE;
    tela.height = Math.round(TEX_ALTURA * TEX_PX_POR_UNIDADE);
    const textura = new THREE.CanvasTexture(tela);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const familia =
      getComputedStyle(container).getPropertyValue('--font-bodoni').trim() || 'Georgia, serif';
    desenharSeda(tela, familia);
    textura.needsUpdate = true;
    let ativo = true;
    document.fonts
      ?.load(`400 38px ${familia}`)
      .then(() => {
        if (!ativo) return;
        desenharSeda(tela, familia);
        textura.needsUpdate = true;
      })
      .catch(() => undefined);

    const seda = new THREE.MeshPhysicalMaterial({
      map: textura,
      side: THREE.DoubleSide,
      roughness: 0.45,
      envMapIntensity: 1,
      sheen: 0.2,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color('#4f6dff'),
    });

    const pendulo = new THREE.Group();
    pendulo.position.y = TOPO_NO + DESLOCAMENTO_Y;
    pendulo.scale.set(ESCALA_X, 1, ESCALA_X);
    cena.add(pendulo);
    const gravata = new THREE.Group();
    gravata.position.y = -TOPO_NO;
    pendulo.add(gravata);

    const geometrias: THREE.BufferGeometry[] = [];

    for (const lado of [1, -1] as const) {
      const alca = new THREE.Mesh(geometriaDaAlca(lado), seda);
      alca.position.z = -0.04;
      alca.castShadow = true;
      geometrias.push(alca.geometry);
      gravata.add(alca);
    }

    const no = new THREE.Mesh(geometriaDoNo(), seda);
    no.position.z = 0.04;
    no.castShadow = true;
    geometrias.push(no.geometry);
    gravata.add(no);

    faixasRef.current.forEach((f, b) => {
      const { topo, base, centro } = faixaLimites(b);
      const geo = geometriaDaFaixa(topo, base, centro);
      geometrias.push(geo);
      const malha = new THREE.Mesh(geo, seda);
      malha.position.y = centro;
      malha.castShadow = true;
      malha.userData.faixa = b;
      malha.visible = !f.cortada || !reduzidoRef.current;
      f.malha = malha;
      gravata.add(malha);
    });

    // Enquadramento: gravata à direita no desktop, centrada no celular
    const enquadrar = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const larguraVisivel = ALTURA_VISIVEL * camera.aspect;
      // No celular, um pouco à direita para não ficar sob a marca do cabeçalho
      pendulo.position.x = larguraVisivel * (camera.aspect > 1.1 ? 0.2 : 0.14);
    };
    enquadrar();
    const observadorTamanho = new ResizeObserver(enquadrar);
    observadorTamanho.observe(container);

    // Ponteiro: balanço leve, cursor e toque para cortar
    const raio = new THREE.Raycaster();
    const ponto = new THREE.Vector2();
    let alvoX = 0;
    let atualX = 0;
    let sobre = false;
    const acertou = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ponto.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raio.setFromCamera(ponto, camera);
      const alvos = [no, ...faixasRef.current.filter((f) => !f.cortada).map((f) => f.malha!)];
      return raio.intersectObjects(alvos, false).length > 0;
    };
    const aoMover = (e: PointerEvent) => {
      const r = container.getBoundingClientRect();
      alvoX = ((e.clientX - r.left) / r.width) * 2 - 1;
      if (e.pointerType === 'mouse') {
        sobre = acertou(e);
        renderer.domElement.style.cursor = sobre ? 'pointer' : 'default';
      }
    };
    const aoSair = () => {
      sobre = false;
    };
    const aoTocar = (e: PointerEvent) => {
      if (acertou(e)) cortar();
    };
    renderer.domElement.addEventListener('pointermove', aoMover);
    renderer.domElement.addEventListener('pointerleave', aoSair);
    renderer.domElement.addEventListener('pointerdown', aoTocar);

    // Saída do herói pelo scroll
    let progresso = 0;
    let gatilho: { kill: () => void } | null = null;
    if (!reduzidoRef.current) {
      Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, st]) => {
        if (!ativo) return;
        g.gsap.registerPlugin(st.ScrollTrigger);
        gatilho = st.ScrollTrigger.create({
          trigger: container.closest('section') ?? container,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (s) => {
            progresso = s.progress;
          },
        });
      });
    }

    // Mola do tranco: a gravata balança quando perde um pedaço
    let balanco = 0;

    const relogio = new THREE.Clock();
    const quadro = () => {
      const dt = Math.min(relogio.getDelta(), 0.05);
      const t = relogio.elapsedTime;
      const parado = reduzidoRef.current;

      if (parado) {
        balanco = 0;
        trancoRef.current = 0;
      } else {
        trancoRef.current += (-60 * balanco - 5 * trancoRef.current) * dt;
        balanco += trancoRef.current * dt;
      }

      atualX += (alvoX - atualX) * 0.06;
      pendulo.rotation.z = parado ? 0 : Math.sin(t * 0.7) * 0.012 - atualX * 0.02 + balanco;
      pendulo.rotation.y = parado ? 0.12 : 0.12 + Math.sin(t * 0.45) * 0.05 + atualX * 0.12;
      pendulo.position.y = TOPO_NO + DESLOCAMENTO_Y + progresso * 3.2;
      pendulo.rotation.x = progresso * 0.25;

      const proxima = faixasRef.current.find((f) => !f.cortada);
      for (const f of faixasRef.current) {
        const m = f.malha;
        if (!m) continue;

        if (!f.cortada) {
          // A faixa que será cortada se ergue sob o cursor: é o convite ao corte
          const alvo = sobre && f === proxima && !parado ? 1 : 0;
          f.erguida += (alvo - f.erguida) * Math.min(1, dt * 14);
          m.position.z = f.erguida * 0.16;
          m.rotation.x = f.erguida * -0.14;
          continue;
        }

        if (!m.visible || parado) continue;
        f.t += dt;
        const queda = Math.max(0, f.t - 0.12);
        m.position.y -= (f.t < 0.12 ? 0.5 : 9.8 * queda * 1.4) * dt;
        m.position.x += f.vx * dt;
        m.position.z += 0.6 * dt;
        m.rotation.z += f.vr * dt;
        m.rotation.x += f.vr * 0.5 * dt;
        if (m.position.y < -16) m.visible = false;
      }
      renderer.render(cena, camera);
    };

    // Só desenha quando o herói está na tela
    const observadorVista = new IntersectionObserver(([entrada]) => {
      renderer.setAnimationLoop(entrada.isIntersecting ? quadro : null);
      if (entrada.isIntersecting) relogio.getDelta();
    });
    observadorVista.observe(container);
    renderer.render(cena, camera);

    let corteInicial: number | undefined;
    if (!reduzidoRef.current && !faixasRef.current.some((f) => f.cortada)) {
      corteInicial = window.setTimeout(() => cortar(), 900);
    }

    return () => {
      ativo = false;
      window.clearTimeout(corteInicial);
      gatilho?.kill();
      observadorVista.disconnect();
      observadorTamanho.disconnect();
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('pointermove', aoMover);
      renderer.domElement.removeEventListener('pointerleave', aoSair);
      renderer.domElement.removeEventListener('pointerdown', aoTocar);
      geometrias.forEach((g) => g.dispose());
      parede.geometry.dispose();
      (parede.material as THREE.Material).dispose();
      seda.dispose();
      textura.dispose();
      ambiente.dispose();
      sala.dispose();
      pmrem.dispose();
      renderer.dispose();
      faixasDaCena.forEach((f) => {
        f.malha = null;
      });
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="Gravata azul listrada dividida em doze faixas numeradas, picotadas como canhoto de rifa"
    />
  );
});
