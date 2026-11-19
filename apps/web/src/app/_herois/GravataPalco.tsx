'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/*
 * Gravata no palco: a mesma mecânica da página inicial (arrastar balança como
 * corrente, tocar corta o pedaço de baixo), mas centrada, grande e com o visual
 * vindo de fora. Cada hero de comparação passa o seu tecido, luz e partículas.
 *
 * O fundo da cena é transparente: as palavras gigantes ficam em HTML, uma camada
 * atrás e outra na frente do canvas. Para o HTML acompanhar o gesto, a cena
 * escreve no elemento pai as variáveis --olhar-x, --olhar-y (de -1 a 1) e
 * --balanco (radianos).
 */

export const PEDACOS = 8;

const ALTURA_PEDACO = 0.74;
const COMPRIMENTO = PEDACOS * ALTURA_PEDACO;
const INICIO_PONTA = COMPRIMENTO - 0.9;
const ALTURA_NO = 0.95;
const MEIA_NO_COLO = 0.4;
const MEIA_MAXIMA = 1;
const ALTURA_VISIVEL = 10.4;
const SOBREPOSICAO = 0.05;

const S_MIN = -ALTURA_NO - 0.2;
const S_MAX = COMPRIMENTO + 0.2;
const TEX_MEIA = 1.25;
const TEX_PX = 256;

export type Tecido = { seda: string; brilho: string; filete: string; numero: string };

export type VisualDaCena = {
  tecido: Tecido;
  /** Variável CSS da fonte dos números bordados, por exemplo --font-display. */
  fonteDosNumeros: string;
  numeroItalico?: boolean;
  /** Escala da gravata em tela larga e em tela estreita (retrato). */
  escala: { largo: number; estreito: number; tablet?: number };
  /**
   * Em tela larga mas pouco larga (1024 por 768), encolhe a gravata para ela não invadir o texto.
   * Fator vai de 0,6 (proporção 1,2) a 1 (proporção 1,6 ou mais).
   */
  encolherEmTelaMedia?: boolean;
  /** Altura do nó, em unidades da cena; metade da altura visível é a borda de cima. */
  topo: { largo: number; estreito: number; tablet?: number };
  /** Posição horizontal do nó, como fração da meia largura visível (de -1 a 1). Padrão 0. */
  lado?: { largo: number; estreito: number };
  /** Giro da gravata inteira, em radianos. Meio pi deita a gravata para a direita. */
  giro?: { largo: number; estreito: number };
  /** Fundo claro liga a sombra projetada numa parede invisível. */
  sombra?: { cor: string; opacidade: number };
  luz: { ceu: string; chao: string; hemisferio: number; chave: number; ambiente: number; deCima?: boolean };
  particulas?: { quantidade: number; cores: string[]; metal: boolean; forma: 'lasca' | 'fita' };
  luzes?: { quantidade: number; cores: string[]; opacidade: number };
  faiscas?: { cores: string[]; metal: boolean };
  /** Cursor sobre a gravata, em sintaxe CSS. */
  cursor?: string;
  rotulo: string;
};

function meia(s: number): number {
  if (s <= INICIO_PONTA) {
    const t = Math.max(0, s) / INICIO_PONTA;
    return MEIA_NO_COLO + Math.pow(t, 1.15) * (MEIA_MAXIMA - MEIA_NO_COLO);
  }
  return Math.max(0, (MEIA_MAXIMA * (COMPRIMENTO - s)) / (COMPRIMENTO - INICIO_PONTA));
}

function formaDoPedaco(sTopo: number, sBase: number): THREE.Shape {
  const cortes = [sTopo];
  if (sTopo < INICIO_PONTA && sBase > INICIO_PONTA) cortes.push(INICIO_PONTA);
  cortes.push(sBase);
  const lado = cortes.map((s) => [meia(s), -(s - sTopo)] as const);
  const forma = new THREE.Shape();
  forma.moveTo(-lado[0][0], lado[0][1]);
  for (const [x, y] of lado) forma.lineTo(x, y);
  for (let i = lado.length - 1; i >= 1; i--) {
    const [x, y] = lado[i];
    if (x > 0) forma.lineTo(-x, y);
  }
  forma.closePath();
  return forma;
}

function formaDoNo(): THREE.Shape {
  const forma = new THREE.Shape();
  forma.moveTo(-0.62, 0);
  forma.lineTo(0.62, 0);
  forma.lineTo(0.42, -ALTURA_NO);
  forma.lineTo(-0.42, -ALTURA_NO);
  forma.closePath();
  return forma;
}

function geometriaDeTecido(
  forma: THREE.Shape,
  sTopo: number,
  profundidade: number,
  espelhar = false,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: profundidade,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.045,
    bevelOffset: -0.045,
    bevelSegments: 5,
    curveSegments: 6,
  });
  geo.translate(0, 0, -profundidade / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + TEX_MEIA) / (TEX_MEIA * 2);
    const s = sTopo - pos.getY(i);
    uv.setXY(i, espelhar ? 1 - u : u, 1 - (s - S_MIN) / (S_MAX - S_MIN));
  }
  uv.needsUpdate = true;
  return geo;
}

function desenharEstampa(
  canvas: HTMLCanvasElement,
  familia: string,
  tecido: Tecido,
  italico: boolean,
  /** Giro da gravata na cena; com a gravata deitada, o número gira ao contrário para ficar de pé. */
  giro: number,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  const u = TEX_PX;
  const pxS = (s: number) => ((s - S_MIN) / (S_MAX - S_MIN)) * ch;

  ctx.fillStyle = tecido.seda;
  ctx.fillRect(0, 0, cw, ch);

  // Trama da sarja de seda
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let k = -ch * 1.5; k < ch * 1.5; k += 4) ctx.fillRect(k, -ch * 1.5, 1.2, ch * 3);
  ctx.restore();

  // Listra repp: um filete largo e um fino, bem espaçados
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(-Math.PI / 4);
  const alcance = ch * 1.5;
  ctx.fillStyle = tecido.filete;
  for (let k = -alcance; k < alcance; k += 0.7 * u) {
    ctx.fillRect(k, -alcance, 0.045 * u, alcance * 2);
    ctx.fillRect(k + 0.085 * u, -alcance, 0.014 * u, alcance * 2);
  }
  ctx.restore();

  // Número bordado de cada pedaço, sobre uma etiqueta da cor da seda
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k < PEDACOS; k++) {
    const naPonta = k === PEDACOS - 1;
    const corpo = (naPonta ? 0.24 : 0.3) * u;
    const y = pxS(k * ALTURA_PEDACO + (naPonta ? 0.27 : ALTURA_PEDACO / 2));
    const texto = String(PEDACOS - k).padStart(2, '0');
    ctx.font = `${italico ? 'italic ' : ''}400 ${corpo}px ${familia}`;
    const largura = ctx.measureText(texto).width + 0.12 * u;
    ctx.save();
    ctx.translate(cw / 2, y);
    // Gravata deitada: o número gira junto para continuar de pé na tela
    if (Math.abs(giro) > Math.PI / 4) ctx.rotate(giro);
    ctx.fillStyle = tecido.seda;
    ctx.beginPath();
    ctx.roundRect(-largura / 2, -corpo * 0.62, largura, corpo * 1.24, corpo * 0.62);
    ctx.fill();
    ctx.fillStyle = tecido.numero;
    ctx.fillText(texto, 0, corpo * 0.05);
    ctx.restore();
  }
}

type Pedaco = {
  malha: THREE.Mesh | null;
  cortado: boolean;
  livre: boolean;
  vx: number;
  vy: number;
  vr: number;
  entrada: number;
};

type Faisca = { vida: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; giro: number };

export type GravataHandle = {
  cortar: () => number | null;
  costurar: () => void;
};

type Props = {
  visual: VisualDaCena;
  /** x e y em px dentro do contêiner; ausentes quando não há WebGL. */
  onCorte: (numero: number, x?: number, y?: number) => void;
  onCostura: () => void;
  className?: string;
};

export const GravataPalco = forwardRef<GravataHandle, Props>(function GravataPalco(
  { visual, onCorte, onCostura, className },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pedacosRef = useRef<Pedaco[]>(
    Array.from({ length: PEDACOS }, () => ({
      malha: null,
      cortado: false,
      livre: false,
      vx: 0,
      vy: 0,
      vr: 0,
      entrada: 1,
    })),
  );
  const cenaRef = useRef<{
    soltar: (indice: number) => { x: number; y: number } | null;
    recolocar: () => void;
    vestir: (tecido: Tecido) => void;
  } | null>(null);
  const visualRef = useRef(visual);
  visualRef.current = visual;
  const onCorteRef = useRef(onCorte);
  const onCosturaRef = useRef(onCostura);
  onCorteRef.current = onCorte;
  onCosturaRef.current = onCostura;

  const cortar = (): number | null => {
    const pedacos = pedacosRef.current;
    let indice = -1;
    for (let k = PEDACOS - 1; k >= 0; k--) {
      if (!pedacos[k].cortado) {
        indice = k;
        break;
      }
    }
    if (indice === -1) return null;
    pedacos[indice].cortado = true;
    const ponto = cenaRef.current?.soltar(indice) ?? null;
    const numero = PEDACOS - indice;
    onCorteRef.current(numero, ponto?.x, ponto?.y);
    return numero;
  };

  const costurar = () => {
    pedacosRef.current.forEach((p, k) => {
      p.cortado = false;
      p.livre = false;
      p.entrada = -k * 0.05;
    });
    cenaRef.current?.recolocar();
    onCosturaRef.current();
  };

  useImperativeHandle(ref, () => ({ cortar, costurar }));

  const chaveDoTecido = JSON.stringify(visual.tecido);
  useEffect(() => {
    cenaRef.current?.vestir(visualRef.current.tecido);
  }, [chaveDoTecido]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const palco = container.parentElement;
    const v = visualRef.current;
    const pedacos = pedacosRef.current;
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    renderer.shadowMap.enabled = Boolean(v.sombra);
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const tela = renderer.domElement;
    tela.style.display = 'block';
    tela.style.touchAction = 'pan-y';
    container.appendChild(tela);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, ALTURA_VISIVEL / 2 / Math.tan(THREE.MathUtils.degToRad(15)));

    const pmrem = new THREE.PMREMGenerator(renderer);
    const sala = new RoomEnvironment();
    const ambiente = pmrem.fromScene(sala, 0.04);
    cena.environment = ambiente.texture;
    cena.environmentIntensity = v.luz.ambiente;

    cena.add(new THREE.HemisphereLight(v.luz.ceu, v.luz.chao, v.luz.hemisferio));
    const chave = new THREE.DirectionalLight(0xfff1dc, v.luz.chave);
    // Luz de vitrine vem de cima; a de estúdio vem da frente e da esquerda
    if (v.luz.deCima) chave.position.set(0, 12, 4);
    else chave.position.set(-3, 6, 10);
    chave.castShadow = Boolean(v.sombra);
    chave.shadow.mapSize.set(1024, 1024);
    chave.shadow.camera.left = -9;
    chave.shadow.camera.right = 9;
    chave.shadow.camera.top = 9;
    chave.shadow.camera.bottom = -9;
    chave.shadow.radius = 10;
    chave.shadow.bias = -0.0005;
    cena.add(chave);

    let parede: THREE.Mesh | null = null;
    if (v.sombra) {
      parede = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 40),
        new THREE.ShadowMaterial({ opacity: v.sombra.opacidade, color: v.sombra.cor }),
      );
      parede.position.z = -0.9;
      parede.receiveShadow = true;
      cena.add(parede);
    }

    // Estampa
    const estampa = document.createElement('canvas');
    estampa.width = TEX_MEIA * 2 * TEX_PX;
    estampa.height = Math.round((S_MAX - S_MIN) * TEX_PX);
    const textura = new THREE.CanvasTexture(estampa);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const familia =
      getComputedStyle(container).getPropertyValue(v.fonteDosNumeros).trim() || 'Georgia, serif';
    const italico = Boolean(v.numeroItalico);
    let tecidoAtual = v.tecido;
    let giroDaEstampa = 0;
    desenharEstampa(estampa, familia, tecidoAtual, italico, giroDaEstampa);
    let ativo = true;
    document.fonts
      ?.load(`${italico ? 'italic ' : ''}400 40px ${familia}`)
      .then(() => {
        if (!ativo) return;
        desenharEstampa(estampa, familia, tecidoAtual, italico, giroDaEstampa);
        textura.needsUpdate = true;
      })
      .catch(() => undefined);

    const seda = new THREE.MeshPhysicalMaterial({
      map: textura,
      roughness: 0.36,
      metalness: 0.12,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(tecidoAtual.brilho),
    });
    const sedaLisa = new THREE.MeshPhysicalMaterial({
      color: tecidoAtual.seda,
      roughness: 0.36,
      metalness: 0.12,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(tecidoAtual.brilho),
    });

    const pendulo = new THREE.Group();
    cena.add(pendulo);
    const descartaveis: THREE.BufferGeometry[] = [];

    // Alças do colarinho, saindo pela borda de cima
    const geoAlca = new THREE.BoxGeometry(0.36, 3.6, 0.1);
    descartaveis.push(geoAlca);
    const alcas: THREE.Mesh[] = [];
    for (const lado of [1, -1]) {
      const alca = new THREE.Mesh(geoAlca, sedaLisa);
      alca.position.set(lado * 0.66, 1.55, -0.16);
      alca.rotation.z = lado * -0.34;
      alca.castShadow = true;
      alcas.push(alca);
      pendulo.add(alca);
    }

    const no = new THREE.Mesh(geometriaDeTecido(formaDoNo(), -ALTURA_NO, 0.3, true), seda);
    no.castShadow = true;
    descartaveis.push(no.geometry);
    pendulo.add(no);

    pedacos.forEach((p, k) => {
      const sTopo = k * ALTURA_PEDACO;
      const geo = geometriaDeTecido(formaDoPedaco(sTopo, sTopo + ALTURA_PEDACO), sTopo, 0.16);
      descartaveis.push(geo);
      const malha = new THREE.Mesh(geo, seda);
      malha.castShadow = true;
      malha.visible = !p.cortado;
      p.malha = malha;
      p.livre = false;
      pendulo.add(malha);
    });

    const auxiliar = new THREE.Object3D();
    const cor = new THREE.Color();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    let larguraVisivel = ALTURA_VISIVEL;

    // Partículas que flutuam em profundidade
    const geoParticula =
      v.particulas?.forma === 'fita'
        ? new THREE.BoxGeometry(0.34, 0.07, 0.006)
        : new THREE.BoxGeometry(0.2, 0.11, 0.006);
    descartaveis.push(geoParticula);
    const matParticula = new THREE.MeshStandardMaterial({
      roughness: v.particulas?.metal ? 0.22 : 0.7,
      metalness: v.particulas?.metal ? 1 : 0,
    });
    const quantidade = v.particulas?.quantidade ?? 0;
    const particulas = new THREE.InstancedMesh(geoParticula, matParticula, Math.max(1, quantidade));
    particulas.visible = quantidade > 0;
    const sementes = Array.from({ length: quantidade }, (_, i) => {
      const cores = v.particulas!.cores;
      particulas.setColorAt(i, cor.set(cores[i % cores.length]));
      return {
        fx: Math.random() - 0.5,
        y: (Math.random() - 0.5) * (ALTURA_VISIVEL + 1),
        z: -4 + Math.random() * 6.5,
        escala: 0.45 + Math.random() * 0.8,
        fase: Math.random() * Math.PI * 2,
        giro: 0.2 + Math.random() * 0.5,
        rx: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
      };
    });
    cena.add(particulas);
    const posicionarParticulas = (t: number) => {
      sementes.forEach((s, i) => {
        const sobe = reduzido ? 0 : Math.sin(t * s.giro + s.fase) * 0.25;
        auxiliar.position.set(s.fx * (larguraVisivel + 2), s.y + sobe, s.z);
        auxiliar.rotation.set(
          s.rx + (reduzido ? 0 : t * s.giro * 0.6),
          0,
          s.rz + (reduzido ? 0 : t * s.giro),
        );
        auxiliar.scale.setScalar(s.escala);
        auxiliar.updateMatrix();
        particulas.setMatrixAt(i, auxiliar.matrix);
      });
      particulas.instanceMatrix.needsUpdate = true;
    };

    // Luzes desfocadas ao fundo
    const telaDeLuz = document.createElement('canvas');
    telaDeLuz.width = 128;
    telaDeLuz.height = 128;
    const pincel = telaDeLuz.getContext('2d');
    if (pincel) {
      const degrade = pincel.createRadialGradient(64, 64, 0, 64, 64, 64);
      degrade.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      degrade.addColorStop(0.55, 'rgba(255, 255, 255, 0.5)');
      degrade.addColorStop(0.85, 'rgba(255, 255, 255, 0.18)');
      degrade.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pincel.fillStyle = degrade;
      pincel.fillRect(0, 0, 128, 128);
    }
    const texturaDeLuz = new THREE.CanvasTexture(telaDeLuz);
    const matLuz = new THREE.MeshBasicMaterial({
      map: texturaDeLuz,
      transparent: true,
      opacity: v.luzes?.opacidade ?? 0,
      depthWrite: false,
      toneMapped: false,
    });
    const geoLuz = new THREE.CircleGeometry(1, 32);
    descartaveis.push(geoLuz);
    const nLuzes = v.luzes?.quantidade ?? 0;
    const luzes = new THREE.InstancedMesh(geoLuz, matLuz, Math.max(1, nLuzes));
    luzes.visible = nLuzes > 0;
    luzes.frustumCulled = false;
    const sementesDeLuz = Array.from({ length: nLuzes }, (_, i) => {
      const cores = v.luzes!.cores;
      luzes.setColorAt(i, cor.set(cores[i % cores.length]).multiplyScalar(0.55 + Math.random() * 0.45));
      return {
        fx: Math.random() - 0.5,
        y: (Math.random() - 0.5) * (ALTURA_VISIVEL + 2),
        z: -9 + Math.random() * 6,
        raio: 0.35 + Math.random() * 1.3,
        fase: Math.random() * Math.PI * 2,
        passo: 0.08 + Math.random() * 0.14,
      };
    });
    cena.add(luzes);
    const posicionarLuzes = (t: number) => {
      sementesDeLuz.forEach((s, i) => {
        const vai = reduzido ? 0 : t * s.passo;
        auxiliar.position.set(
          s.fx * (larguraVisivel + 8) + Math.sin(vai + s.fase) * 0.8,
          s.y + Math.cos(vai * 0.7 + s.fase) * 0.6,
          s.z,
        );
        auxiliar.rotation.set(0, 0, 0);
        auxiliar.scale.setScalar(s.raio);
        auxiliar.updateMatrix();
        luzes.setMatrixAt(i, auxiliar.matrix);
      });
      luzes.instanceMatrix.needsUpdate = true;
    };

    // Faíscas do corte
    const FAISCAS = 36;
    const matFaisca = new THREE.MeshStandardMaterial({
      roughness: v.faiscas?.metal ? 0.22 : 0.7,
      metalness: v.faiscas?.metal ? 1 : 0,
    });
    const faiscasMalha = new THREE.InstancedMesh(geoParticula, matFaisca, FAISCAS);
    faiscasMalha.frustumCulled = false;
    const coresDaFaisca = v.faiscas?.cores ?? ['#ffffff'];
    const faiscas: Faisca[] = Array.from({ length: FAISCAS }, (_, i) => {
      faiscasMalha.setColorAt(i, cor.set(coresDaFaisca[i % coresDaFaisca.length]));
      faiscasMalha.setMatrixAt(i, zero);
      return { vida: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, giro: 0 };
    });
    faiscasMalha.visible = Boolean(v.faiscas);
    cena.add(faiscasMalha);

    let topoAtual = v.topo.largo;
    let giroAtual = 0;
    const enquadrar = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      tela.style.width = '100%';
      tela.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      larguraVisivel = ALTURA_VISIVEL * camera.aspect;
      const largo = camera.aspect > 1.1;
      // Tablet em pé tem mais altura sobrando que o celular: a gravata cresce e pode descer
      const tablet = !largo && camera.aspect >= 0.65;
      topoAtual = largo ? v.topo.largo : tablet ? (v.topo.tablet ?? v.topo.estreito) : v.topo.estreito;
      const lado = v.lado ? (largo ? v.lado.largo : v.lado.estreito) : 0;
      pendulo.position.set((lado * larguraVisivel) / 2, topoAtual, 0);
      giroAtual = v.giro ? (largo ? v.giro.largo : v.giro.estreito) : 0;
      pendulo.rotation.z = giroAtual;
      if (giroAtual !== giroDaEstampa) {
        giroDaEstampa = giroAtual;
        desenharEstampa(estampa, familia, tecidoAtual, italico, giroDaEstampa);
        textura.needsUpdate = true;
      }
      const fatorLargo = v.encolherEmTelaMedia ? THREE.MathUtils.clamp(0.5 + (camera.aspect - 1.1), 0.6, 1) : 1;
      pendulo.scale.setScalar(
        largo ? v.escala.largo * fatorLargo : tablet ? (v.escala.tablet ?? v.escala.estreito * 1.2) : v.escala.estreito,
      );
      // Em tela estreita o nó fica abaixo da barra e as alças sumiriam atrás dela
      for (const alca of alcas) alca.visible = largo;
      posicionarParticulas(0);
      posicionarLuzes(0);
    };
    enquadrar();
    const observadorTamanho = new ResizeObserver(enquadrar);
    observadorTamanho.observe(container);

    const angulos = new Array<number>(PEDACOS + 1).fill(0);
    let velocidade = 0;

    const centroNaTela = (malha: THREE.Mesh) => {
      const p = new THREE.Vector3(0, -ALTURA_PEDACO / 2, 0);
      malha.localToWorld(p);
      const mundo = p.clone();
      p.project(camera);
      return {
        mundo,
        x: ((p.x + 1) / 2) * container.clientWidth,
        y: ((1 - p.y) / 2) * container.clientHeight,
      };
    };

    cenaRef.current = {
      soltar: (indice) => {
        const p = pedacos[indice];
        const malha = p.malha;
        if (!malha) return null;
        const ponto = centroNaTela(malha);
        if (reduzido) {
          malha.visible = false;
          return { x: ponto.x, y: ponto.y };
        }
        cena.attach(malha);
        p.livre = true;
        const lado = Math.random() < 0.5 ? -1 : 1;
        p.vx = lado * (1 + Math.random() * 1.5) + velocidade * 1.5;
        p.vy = 3 + Math.random() * 2;
        p.vr = lado * (3 + Math.random() * 3);
        velocidade += -lado * 1.1;
        if (v.faiscas) {
          let lancadas = 0;
          for (const f of faiscas) {
            if (f.vida > 0) continue;
            f.vida = 0.9 + Math.random() * 0.5;
            f.x = ponto.mundo.x;
            f.y = ponto.mundo.y + ALTURA_PEDACO / 2;
            f.z = ponto.mundo.z + 0.3;
            const direcao = Math.random() * Math.PI * 2;
            const forca = 2 + Math.random() * 4;
            f.vx = Math.cos(direcao) * forca;
            f.vy = Math.sin(direcao) * forca + 3;
            f.vz = (Math.random() - 0.3) * 3;
            f.giro = (Math.random() - 0.5) * 14;
            if (++lancadas >= 14) break;
          }
        }
        return { x: ponto.x, y: ponto.y };
      },
      recolocar: () => {
        for (const p of pedacos) {
          if (!p.malha) continue;
          pendulo.add(p.malha);
          p.malha.visible = true;
          p.malha.scale.setScalar(reduzido ? 1 : 0);
          p.malha.rotation.set(0, 0, 0);
          if (reduzido) p.entrada = 1;
        }
      },
      vestir: (novo) => {
        tecidoAtual = novo;
        desenharEstampa(estampa, familia, novo, italico, giroDaEstampa);
        textura.needsUpdate = true;
        seda.sheenColor.set(novo.brilho);
        sedaLisa.color.set(novo.seda);
        sedaLisa.sheenColor.set(novo.brilho);
        if (!reduzido) velocidade += 0.9;
      },
    };

    // Ponteiro
    const raio = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const noPlano = new THREE.Vector3();
    let olharX = 0;
    let olharY = 0;
    let suaveX = 0;
    let suaveY = 0;
    let arrasto: { id: number; x: number; y: number; t: number; moveu: boolean } | null = null;
    let anguloDoArrasto = 0;
    let sobre = false;
    const cursorSobre = v.cursor ?? 'grab';

    const mirar = (e: PointerEvent) => {
      const r = tela.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raio.setFromCamera(ndc, camera);
    };
    const acertou = (e: PointerEvent) => {
      mirar(e);
      const alvos = [no, ...pedacos.filter((p) => !p.cortado && p.malha).map((p) => p.malha!)];
      return raio.intersectObjects(alvos, false).length > 0;
    };
    const aoApertar = (e: PointerEvent) => {
      if (!acertou(e)) return;
      arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moveu: false };
      tela.setPointerCapture?.(e.pointerId);
      tela.style.cursor = 'grabbing';
    };
    const aoMover = (e: PointerEvent) => {
      mirar(e);
      olharX = ndc.x;
      olharY = ndc.y;
      if (arrasto && e.pointerId === arrasto.id) {
        if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) > 8) arrasto.moveu = true;
        if (raio.ray.intersectPlane(plano, noPlano)) {
          anguloDoArrasto = THREE.MathUtils.clamp(
            Math.atan2(noPlano.x - pendulo.position.x, pendulo.position.y - noPlano.y) - giroAtual,
            -1.25,
            1.25,
          );
        }
        return;
      }
      if (e.pointerType === 'mouse') {
        sobre = acertou(e);
        tela.style.cursor = sobre ? cursorSobre : 'default';
      }
    };
    const aoSair = () => {
      sobre = false;
    };
    const aoSoltar = (e: PointerEvent) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const toque = !arrasto.moveu && performance.now() - arrasto.t < 500;
      arrasto = null;
      tela.style.cursor = cursorSobre;
      if (toque && e.type === 'pointerup') cortar();
    };
    tela.addEventListener('pointerdown', aoApertar);
    tela.addEventListener('pointermove', aoMover);
    tela.addEventListener('pointerup', aoSoltar);
    tela.addEventListener('pointercancel', aoSoltar);
    tela.addEventListener('pointerleave', aoSair);

    let rolagem = 0;
    const aoRolar = () => {
      if (reduzido) return;
      const r = container.getBoundingClientRect();
      rolagem = THREE.MathUtils.clamp(-r.top / (r.height || 1), 0, 1);
    };
    window.addEventListener('scroll', aoRolar, { passive: true });

    // Começa no infinito: comparar com NaN dá sempre falso e a variável nunca seria escrita
    let ultimoX = Number.POSITIVE_INFINITY;
    let ultimoY = Number.POSITIVE_INFINITY;
    let ultimoB = Number.POSITIVE_INFINITY;
    const escreverVariaveis = () => {
      if (!palco) return;
      if (Math.abs(suaveX - ultimoX) > 0.002) {
        palco.style.setProperty('--olhar-x', suaveX.toFixed(3));
        ultimoX = suaveX;
      }
      if (Math.abs(suaveY - ultimoY) > 0.002) {
        palco.style.setProperty('--olhar-y', suaveY.toFixed(3));
        ultimoY = suaveY;
      }
      if (Math.abs(angulos[0] - ultimoB) > 0.002) {
        palco.style.setProperty('--balanco', angulos[0].toFixed(3));
        ultimoB = angulos[0];
      }
    };

    /*
     * Linha de corte: a costura entre o próximo pedaço e o de cima, projetada na tela.
     * O HTML desenha ali a tesoura e o tracejado, lendo --corte-x, --corte-y (px),
     * --corte-ang (graus), --corte-len (px) e --corte-visivel (0 ou 1).
     */
    let ergue = 0;
    const ultimoCorte = {
      x: Number.POSITIVE_INFINITY,
      y: Number.POSITIVE_INFINITY,
      a: Number.POSITIVE_INFINITY,
      l: Number.POSITIVE_INFINITY,
      v: -1,
    };
    const pontoA = new THREE.Vector3();
    const pontoB = new THREE.Vector3();
    const escreverCostura = (c: { x: number; y: number; a: number; meia: number } | null) => {
      if (!palco) return;
      const visivel = c ? 1 : 0;
      if (visivel !== ultimoCorte.v) {
        palco.style.setProperty('--corte-visivel', String(visivel));
        ultimoCorte.v = visivel;
      }
      if (!c) return;
      const px = Math.cos(c.a) * c.meia;
      const py = Math.sin(c.a) * c.meia;
      pendulo.updateMatrixWorld();
      pontoA.set(c.x + px, c.y + py, 0.2);
      pontoB.set(c.x - px, c.y - py, 0.2);
      pendulo.localToWorld(pontoA).project(camera);
      pendulo.localToWorld(pontoB).project(camera);
      const w = container.clientWidth;
      const h = container.clientHeight;
      const ax = ((pontoA.x + 1) / 2) * w;
      const ay = ((1 - pontoA.y) / 2) * h;
      const bx = ((pontoB.x + 1) / 2) * w;
      const by = ((1 - pontoB.y) / 2) * h;
      const x = (ax + bx) / 2;
      const y = (ay + by) / 2;
      const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
      const len = Math.hypot(bx - ax, by - ay);
      if (Math.abs(x - ultimoCorte.x) > 0.5 || Math.abs(y - ultimoCorte.y) > 0.5) {
        palco.style.setProperty('--corte-x', `${x.toFixed(1)}px`);
        palco.style.setProperty('--corte-y', `${y.toFixed(1)}px`);
        ultimoCorte.x = x;
        ultimoCorte.y = y;
      }
      if (Math.abs(ang - ultimoCorte.a) > 0.3 || Math.abs(len - ultimoCorte.l) > 0.5) {
        palco.style.setProperty('--corte-ang', `${ang.toFixed(1)}deg`);
        palco.style.setProperty('--corte-len', `${len.toFixed(1)}px`);
        ultimoCorte.a = ang;
        ultimoCorte.l = len;
      }
    };

    const relogio = new THREE.Clock();
    const quadro = () => {
      const dt = Math.min(relogio.getDelta(), 0.05);
      const t = relogio.elapsedTime;

      if (!reduzido) {
        suaveX += (olharX - suaveX) * Math.min(1, dt * 3);
        suaveY += (olharY - suaveY) * Math.min(1, dt * 3);
        camera.position.x = suaveX * 0.55;
        camera.position.y = suaveY * 0.3;
        camera.lookAt(0, 0, 0);
      }

      if (arrasto?.moveu) {
        const novo = angulos[0] + (anguloDoArrasto - angulos[0]) * Math.min(1, dt * 20);
        velocidade = (novo - angulos[0]) / dt;
        angulos[0] = novo;
      } else if (reduzido) {
        velocidade = 0;
        angulos[0] = 0;
      } else {
        const repouso = suaveX * 0.06 + Math.sin(t * 0.8) * 0.018;
        velocidade += (-20 * Math.sin(angulos[0] - repouso) - 2.3 * velocidade) * dt;
        velocidade = THREE.MathUtils.clamp(velocidade, -9, 9);
        angulos[0] += velocidade * dt;
      }
      const atraso = reduzido ? 1 : 1 - Math.exp(-dt * 11);
      for (let i = 1; i <= PEDACOS; i++) angulos[i] += (angulos[i - 1] - angulos[i]) * atraso;

      no.rotation.z = angulos[0];
      const alcance = ALTURA_NO - SOBREPOSICAO;
      let jx = Math.sin(angulos[0]) * alcance;
      let jy = -Math.cos(angulos[0]) * alcance;

      // O próximo pedaço a cair é o último ainda preso; ele se ergue sob o cursor
      let proxima = -1;
      for (let k = PEDACOS - 1; k >= 0; k--) {
        if (!pedacos[k].cortado) {
          proxima = k;
          break;
        }
      }
      ergue += ((sobre && !reduzido ? 1 : 0) - ergue) * Math.min(1, dt * 14);
      let costura: { x: number; y: number; a: number; meia: number } | null = null;

      for (let k = 0; k < PEDACOS; k++) {
        const p = pedacos[k];
        const m = p.malha;
        if (!m) continue;
        if (k === proxima) {
          costura = { x: jx, y: jy, a: angulos[k + 1], meia: meia(k * ALTURA_PEDACO) };
        }
        if (p.livre) {
          if (!m.visible) continue;
          p.vy -= 22 * dt;
          m.position.x += p.vx * dt;
          m.position.y += p.vy * dt;
          m.position.z += 1.4 * dt;
          m.rotation.z += p.vr * dt;
          m.rotation.x += p.vr * 0.6 * dt;
          if (m.position.y < -ALTURA_VISIVEL) m.visible = false;
          continue;
        }
        if (p.cortado) continue;
        const a = angulos[k + 1];
        const lift = k === proxima ? ergue : 0;
        m.position.set(jx, jy, lift * 0.18);
        m.rotation.set(lift * -0.12, 0, a);
        if (p.entrada < 1) {
          p.entrada = Math.min(1, p.entrada + dt / 0.35);
          m.scale.setScalar(1 - Math.pow(1 - Math.max(0, p.entrada), 3));
        }
        jx += Math.sin(a) * ALTURA_PEDACO;
        jy -= Math.cos(a) * ALTURA_PEDACO;
      }

      if (!reduzido) {
        posicionarParticulas(t);
        posicionarLuzes(t);
      }

      pendulo.position.y = topoAtual + rolagem * 3.2;
      pendulo.rotation.x = rolagem * 0.3;

      let mexeu = false;
      faiscas.forEach((f, i) => {
        if (f.vida <= 0) return;
        mexeu = true;
        f.vida -= dt;
        f.vy -= 14 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        if (f.vida <= 0) {
          faiscasMalha.setMatrixAt(i, zero);
          return;
        }
        auxiliar.position.set(f.x, f.y, f.z);
        auxiliar.rotation.set(f.vida * f.giro, 0, f.vida * f.giro * 0.7);
        auxiliar.scale.setScalar(Math.min(1, f.vida * 2.5));
        auxiliar.updateMatrix();
        faiscasMalha.setMatrixAt(i, auxiliar.matrix);
      });
      if (mexeu) faiscasMalha.instanceMatrix.needsUpdate = true;

      escreverVariaveis();
      escreverCostura(costura);
      renderer.render(cena, camera);
    };

    const observadorVista = new IntersectionObserver(([entrada]) => {
      renderer.setAnimationLoop(entrada.isIntersecting ? quadro : null);
      if (entrada.isIntersecting) relogio.getDelta();
    });
    observadorVista.observe(container);
    quadro();

    let empurrao: number | undefined;
    if (!reduzido) empurrao = window.setTimeout(() => (velocidade += 1.6), 700);

    return () => {
      ativo = false;
      cenaRef.current = null;
      window.clearTimeout(empurrao);
      window.removeEventListener('scroll', aoRolar);
      observadorVista.disconnect();
      observadorTamanho.disconnect();
      renderer.setAnimationLoop(null);
      tela.removeEventListener('pointerdown', aoApertar);
      tela.removeEventListener('pointermove', aoMover);
      tela.removeEventListener('pointerup', aoSoltar);
      tela.removeEventListener('pointercancel', aoSoltar);
      tela.removeEventListener('pointerleave', aoSair);
      descartaveis.forEach((g) => g.dispose());
      if (parede) {
        parede.geometry.dispose();
        (parede.material as THREE.Material).dispose();
      }
      particulas.dispose();
      faiscasMalha.dispose();
      luzes.dispose();
      matParticula.dispose();
      matFaisca.dispose();
      matLuz.dispose();
      texturaDeLuz.dispose();
      seda.dispose();
      sedaLisa.dispose();
      textura.dispose();
      ambiente.dispose();
      sala.dispose();
      pmrem.dispose();
      renderer.dispose();
      pedacos.forEach((p) => {
        p.malha = null;
        p.livre = false;
      });
      if (container.contains(tela)) container.removeChild(tela);
    };
  }, []);

  return <div ref={containerRef} className={className} role="img" aria-label={visual.rotulo} />;
});
