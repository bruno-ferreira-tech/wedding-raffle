'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/*
 * Gravata de seda champanhe, pendurada por um nó, sobre fundo noite.
 * O visitante arrasta para balançar (ela dobra como corrente) e toca para cortar
 * o pedaço de baixo, que cai soltando lascas de ouro. Em volta, folha de ouro
 * flutua em profundidade e acompanha o cursor.
 * Essência seguida: apps/web/referencia/tokens.md.
 */

export const PEDACOS = 8;

const ALTURA_PEDACO = 0.74;
const COMPRIMENTO = PEDACOS * ALTURA_PEDACO;
const INICIO_PONTA = COMPRIMENTO - 0.9;
const ALTURA_NO = 0.95;
const MEIA_NO_COLO = 0.4;
const MEIA_MAXIMA = 1;
const ALTURA_VISIVEL = 10.4;
const PIVO_Y = 4.7;
const SOBREPOSICAO = 0.05;

// Faixa de textura, medida em distância ao longo da gravata (s) e meia largura
const S_MIN = -ALTURA_NO - 0.2;
const S_MAX = COMPRIMENTO + 0.2;
const TEX_MEIA = 1.25;
const TEX_PX = 256;

const CONFETES = 46;
const FAISCAS = 40;

const COR = {
  seda: '#c9a561',
  sedaClara: '#f1dcae',
  ouro: '#d9b878',
  ouroFundo: '#a9823d',
  marfim: '#f3f1ec',
  noite: '#0e1020',
};
export type Tema = 'esmeralda' | 'champanhe' | 'rose' | 'prata';

// Os tecidos seguem os temas que o casal escolhe no produto
const TECIDOS: Record<Tema, { seda: string; brilho: string; filete: string; numero: string }> = {
  esmeralda: { seda: '#0f6a50', brilho: '#8fe0c0', filete: '#d9b878', numero: '#f1dcae' },
  champanhe: { seda: '#c9a561', brilho: '#f1dcae', filete: '#0e1020', numero: '#0e1020' },
  rose: { seda: '#d99a8c', brilho: '#ffd9cf', filete: '#5a1a2b', numero: '#5a1a2b' },
  prata: { seda: '#b9bfc9', brilho: '#ffffff', filete: '#14161a', numero: '#14161a' },
};

// Lascas de folha de ouro: tons próximos, nada colorido
const PALETA_CONFETE = [COR.ouro, COR.sedaClara, COR.ouro, COR.ouroFundo, COR.marfim];

function meia(s: number): number {
  if (s <= INICIO_PONTA) {
    const t = Math.max(0, s) / INICIO_PONTA;
    return MEIA_NO_COLO + Math.pow(t, 1.15) * (MEIA_MAXIMA - MEIA_NO_COLO);
  }
  return Math.max(0, (MEIA_MAXIMA * (COMPRIMENTO - s)) / (COMPRIMENTO - INICIO_PONTA));
}

/** Contorno de um trecho da lâmina, com a origem no centro da borda de cima (a junta). */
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

/** Extrusão com borda arredondada (é o que deixa a peça gordinha) e textura plana. */
function geometriaGordinha(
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

function desenharEstampa(canvas: HTMLCanvasElement, familia: string, tema: Tema) {
  const tecido = TECIDOS[tema];
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  const u = TEX_PX;
  const pxS = (s: number) => ((s - S_MIN) / (S_MAX - S_MIN)) * ch;

  ctx.fillStyle = tecido.seda;
  ctx.fillRect(0, 0, cw, ch);

  // Trama fina da sarja de seda
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let k = -ch * 1.5; k < ch * 1.5; k += 4) ctx.fillRect(k, -ch * 1.5, 1.2, ch * 3);
  ctx.restore();

  // Listra repp discreta: dois filetes marinho bem espaçados
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate(-Math.PI / 4);
  const alcance = ch * 1.5;
  const periodo = 0.7 * u;
  ctx.fillStyle = tecido.filete;
  for (let k = -alcance; k < alcance; k += periodo) {
    ctx.fillRect(k, -alcance, 0.045 * u, alcance * 2);
    ctx.fillRect(k + 0.085 * u, -alcance, 0.014 * u, alcance * 2);
  }
  ctx.restore();

  // Número de cada pedaço, bordado em marinho sobre a seda
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k < PEDACOS; k++) {
    const naPonta = k === PEDACOS - 1;
    const corpo = (naPonta ? 0.24 : 0.3) * u;
    const y = pxS(k * ALTURA_PEDACO + (naPonta ? 0.27 : ALTURA_PEDACO / 2));
    const texto = String(PEDACOS - k).padStart(2, '0');
    ctx.font = `400 ${corpo}px ${familia}`;
    const largura = ctx.measureText(texto).width + 0.12 * u;
    ctx.fillStyle = tecido.seda;
    ctx.beginPath();
    ctx.roundRect(cw / 2 - largura / 2, y - corpo * 0.62, largura, corpo * 1.24, corpo * 0.62);
    ctx.fill();
    ctx.fillStyle = tecido.numero;
    ctx.fillText(texto, cw / 2, y + corpo * 0.05);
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
  /** x e y em px dentro do contêiner, quando a cena 3D está ativa. */
  onCorte: (numero: number, x?: number, y?: number) => void;
  onCostura: () => void;
  onMexer?: () => void;
  /** Tecido da gravata; segue os temas do produto. */
  tema?: Tema;
  className?: string;
};

export const GravataBrinquedo = forwardRef<GravataHandle, Props>(function GravataBrinquedo(
  { onCorte, onCostura, onMexer, tema = 'esmeralda', className },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Índice 0 é o pedaço junto ao nó; o último é a ponta, o primeiro a ser cortado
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
  const reduzidoRef = useRef(false);
  // A cena, quando existe, registra aqui o que fazer no corte e na costura
  const cenaRef = useRef<{
    soltar: (indice: number) => { x: number; y: number } | null;
    recolocar: () => void;
    vestir: (tema: Tema) => void;
  } | null>(null);
  const temaRef = useRef(tema);
  temaRef.current = tema;
  const onCorteRef = useRef(onCorte);
  const onCosturaRef = useRef(onCostura);
  const onMexerRef = useRef(onMexer);
  onCorteRef.current = onCorte;
  onCosturaRef.current = onCostura;
  onMexerRef.current = onMexer;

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

  useEffect(() => {
    cenaRef.current?.vestir(tema);
  }, [tema]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const pedacos = pedacosRef.current;
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reduzidoRef.current = reduzido;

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
    // Fundo escuro: sombra projetada não aparece, então fica desligada
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const tela = renderer.domElement;
    tela.style.display = 'block';
    tela.style.touchAction = 'pan-y';
    container.appendChild(tela);

    const cena = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const distancia = ALTURA_VISIVEL / 2 / Math.tan(THREE.MathUtils.degToRad(15));
    camera.position.set(0, 0, distancia);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const sala = new RoomEnvironment();
    const ambiente = pmrem.fromScene(sala, 0.04);
    cena.environment = ambiente.texture;
    cena.environmentIntensity = 0.5;

    cena.add(new THREE.HemisphereLight(0xfff3dc, 0x1a1d38, 0.5));
    const chave = new THREE.DirectionalLight(0xffe9c4, 2);
    chave.position.set(-3, 6, 10);
    chave.castShadow = true;
    chave.shadow.mapSize.set(1024, 1024);
    chave.shadow.camera.left = -9;
    chave.shadow.camera.right = 9;
    chave.shadow.camera.top = 8;
    chave.shadow.camera.bottom = -8;
    chave.shadow.radius = 8;
    chave.shadow.bias = -0.0005;
    cena.add(chave);

    const parede = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 40),
      new THREE.ShadowMaterial({ opacity: 0.22, color: 0x7a1f10 }),
    );
    parede.position.z = -1.1;
    parede.receiveShadow = true;
    cena.add(parede);

    // Estampa
    const estampa = document.createElement('canvas');
    estampa.width = TEX_MEIA * 2 * TEX_PX;
    estampa.height = Math.round((S_MAX - S_MIN) * TEX_PX);
    const textura = new THREE.CanvasTexture(estampa);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const familia =
      getComputedStyle(container).getPropertyValue('--font-display').trim() || 'Georgia, serif';
    desenharEstampa(estampa, familia, temaRef.current);
    let ativo = true;
    document.fonts
      ?.load(`400 40px ${familia}`)
      .then(() => {
        if (!ativo) return;
        desenharEstampa(estampa, familia, temaRef.current);
        textura.needsUpdate = true;
      })
      .catch(() => undefined);

    // Cetim de seda: brilho largo e macio, sem cara de plástico
    const verniz = new THREE.MeshPhysicalMaterial({
      map: textura,
      roughness: 0.36,
      metalness: 0.15,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(TECIDOS[temaRef.current].brilho),
    });
    const vernizLiso = new THREE.MeshPhysicalMaterial({
      color: TECIDOS[temaRef.current].seda,
      roughness: 0.36,
      metalness: 0.15,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color(TECIDOS[temaRef.current].brilho),
    });

    const pendulo = new THREE.Group();
    cena.add(pendulo);
    const descartaveis: THREE.BufferGeometry[] = [];

    // Alças do colarinho, paradas, saindo pela borda de cima
    const geoAlca = new THREE.BoxGeometry(0.36, 3.2, 0.1);
    descartaveis.push(geoAlca);
    const alcas: THREE.Mesh[] = [];
    for (const lado of [1, -1]) {
      const alca = new THREE.Mesh(geoAlca, vernizLiso);
      alca.position.set(lado * 0.62, 1.4, -0.16);
      alca.rotation.z = lado * -0.36;
      alca.castShadow = true;
      alcas.push(alca);
      pendulo.add(alca);
    }

    const no = new THREE.Mesh(geometriaGordinha(formaDoNo(), -ALTURA_NO, 0.3, true), verniz);
    no.castShadow = true;
    descartaveis.push(no.geometry);
    pendulo.add(no);

    pedacos.forEach((p, k) => {
      const sTopo = k * ALTURA_PEDACO;
      const geo = geometriaGordinha(formaDoPedaco(sTopo, sTopo + ALTURA_PEDACO), sTopo, 0.16);
      descartaveis.push(geo);
      const malha = new THREE.Mesh(geo, verniz);
      malha.castShadow = true;
      malha.visible = !p.cortado;
      p.malha = malha;
      p.livre = false;
      pendulo.add(malha);
    });

    // Confete que flutua em profundidade
    // Lascas finas de folha de ouro: faíscam quando giram contra a luz
    const geoConfete = new THREE.BoxGeometry(0.2, 0.11, 0.006);
    const matConfete = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 1 });
    descartaveis.push(geoConfete);
    const confete = new THREE.InstancedMesh(geoConfete, matConfete, CONFETES);
    confete.castShadow = true;
    const cor = new THREE.Color();
    const sementes = Array.from({ length: CONFETES }, (_, i) => {
      confete.setColorAt(i, cor.set(PALETA_CONFETE[i % PALETA_CONFETE.length]));
      // A coluna do texto fica livre: lasca sobre letra vira sujeira
      let fx = Math.random() - 0.5;
      let y = (Math.random() - 0.5) * (ALTURA_VISIVEL + 1);
      while (fx < 0.08 && y > -2.8 && y < 4.2) {
        fx = Math.random() - 0.5;
        y = (Math.random() - 0.5) * (ALTURA_VISIVEL + 1);
      }
      return {
        fx,
        y,
        z: -3.5 + Math.random() * 6,
        escala: 0.45 + Math.random() * 0.8,
        fase: Math.random() * Math.PI * 2,
        giro: 0.2 + Math.random() * 0.5,
        rx: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
      };
    });
    cena.add(confete);

    const auxiliar = new THREE.Object3D();
    let larguraVisivel = ALTURA_VISIVEL;

    // Luzes de festa fora de foco, ao fundo: dão vida ao campo escuro sem competir com o objeto
    const LUZES = 16;
    const geoLuz = new THREE.CircleGeometry(1, 32);
    // Disco com borda esfumada: luz desfocada, não bolinha chapada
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
      opacity: 0.16,
      depthWrite: false,
      toneMapped: false,
    });
    descartaveis.push(geoLuz);
    const luzes = new THREE.InstancedMesh(geoLuz, matLuz, LUZES);
    luzes.frustumCulled = false;
    const sementesDeLuz = Array.from({ length: LUZES }, (_, i) => {
      luzes.setColorAt(i, cor.set(i % 3 === 0 ? COR.sedaClara : COR.ouro).multiplyScalar(0.55 + Math.random() * 0.45));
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
        auxiliar.scale.setScalar(s.raio * (1 + (reduzido ? 0 : Math.sin(vai * 2 + s.fase) * 0.08)));
        auxiliar.updateMatrix();
        luzes.setMatrixAt(i, auxiliar.matrix);
      });
      luzes.instanceMatrix.needsUpdate = true;
    };

    // Faíscas do corte
    const faiscasMalha = new THREE.InstancedMesh(geoConfete, matConfete, FAISCAS);
    const faiscas: Faisca[] = Array.from({ length: FAISCAS }, (_, i) => {
      faiscasMalha.setColorAt(i, cor.set(PALETA_CONFETE[i % PALETA_CONFETE.length]));
      return { vida: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, giro: 0 };
    });
    faiscasMalha.frustumCulled = false;
    cena.add(faiscasMalha);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < FAISCAS; i++) faiscasMalha.setMatrixAt(i, zero);

    const posicionarConfete = (t: number) => {
      sementes.forEach((s, i) => {
        const sobe = reduzido ? 0 : Math.sin(t * s.giro + s.fase) * 0.25;
        auxiliar.position.set(s.fx * (larguraVisivel + 2), s.y + sobe, s.z);
        auxiliar.rotation.set(s.rx + (reduzido ? 0 : t * s.giro * 0.6), 0, s.rz + (reduzido ? 0 : t * s.giro));
        auxiliar.scale.setScalar(s.escala);
        auxiliar.updateMatrix();
        confete.setMatrixAt(i, auxiliar.matrix);
      });
      confete.instanceMatrix.needsUpdate = true;
    };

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
      // No arranjo largo a gravata é maior e fica mais perto do título
      pendulo.position.set(larguraVisivel * (largo ? 0.1 : 0.3), PIVO_Y, 0);
      pendulo.scale.setScalar(largo ? 1.2 : camera.aspect < 0.7 ? 0.8 : 1);
      // Em tela estreita as alças passariam por cima do link de entrada
      for (const alca of alcas) alca.visible = largo;
      posicionarConfete(0);
      posicionarLuzes(0);
    };
    enquadrar();
    const observadorTamanho = new ResizeObserver(enquadrar);
    observadorTamanho.observe(container);

    // Corrente: ângulo 0 é o nó; os seguintes são os pedaços, cada um atrasado em relação ao de cima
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
          if (++lancadas >= 16) break;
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
        const tecido = TECIDOS[novo];
        desenharEstampa(estampa, familia, novo);
        textura.needsUpdate = true;
        verniz.sheenColor.set(tecido.brilho);
        vernizLiso.color.set(tecido.seda);
        vernizLiso.sheenColor.set(tecido.brilho);
        // A troca de tecido dá um leve balanço, como quem ajeita a gravata
        if (!reduzido) velocidade += 0.9;
      },
    };

    // Ponteiro: paralaxe, arrastar para balançar, tocar para cortar
    const raio = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const noPlano = new THREE.Vector3();
    let olharX = 0;
    let olharY = 0;
    let arrasto: { id: number; x: number; y: number; t: number; moveu: boolean } | null = null;
    let anguloDoArrasto = 0;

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
      onMexerRef.current?.();
    };
    const aoMover = (e: PointerEvent) => {
      mirar(e);
      olharX = ndc.x;
      olharY = ndc.y;
      if (arrasto && e.pointerId === arrasto.id) {
        if (Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) > 8) arrasto.moveu = true;
        if (raio.ray.intersectPlane(plano, noPlano)) {
          anguloDoArrasto = THREE.MathUtils.clamp(
            Math.atan2(noPlano.x - pendulo.position.x, pendulo.position.y - noPlano.y),
            -1.25,
            1.25,
          );
        }
        return;
      }
      if (e.pointerType === 'mouse') tela.style.cursor = acertou(e) ? 'grab' : 'default';
    };
    const aoSoltar = (e: PointerEvent) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const toque = !arrasto.moveu && performance.now() - arrasto.t < 500;
      arrasto = null;
      tela.style.cursor = 'grab';
      if (toque && e.type === 'pointerup') cortar();
    };
    tela.addEventListener('pointerdown', aoApertar);
    tela.addEventListener('pointermove', aoMover);
    tela.addEventListener('pointerup', aoSoltar);
    tela.addEventListener('pointercancel', aoSoltar);

    let rolagem = 0;
    const aoRolar = () => {
      if (reduzido) return;
      const r = container.getBoundingClientRect();
      rolagem = THREE.MathUtils.clamp(-r.top / (r.height || 1), 0, 1);
    };
    window.addEventListener('scroll', aoRolar, { passive: true });

    const relogio = new THREE.Clock();
    const quadro = () => {
      const dt = Math.min(relogio.getDelta(), 0.05);
      const t = relogio.elapsedTime;

      // Paralaxe da câmera: o confete de perto anda mais que o de longe
      if (!reduzido) {
        camera.position.x += (olharX * 0.6 - camera.position.x) * Math.min(1, dt * 3);
        camera.position.y += (olharY * 0.35 - camera.position.y) * Math.min(1, dt * 3);
        camera.lookAt(0, 0, 0);
      }

      // Pêndulo
      if (arrasto?.moveu) {
        const novo = angulos[0] + (anguloDoArrasto - angulos[0]) * Math.min(1, dt * 20);
        velocidade = (novo - angulos[0]) / dt;
        angulos[0] = novo;
      } else if (reduzido) {
        velocidade = 0;
        angulos[0] = 0;
      } else {
        const repouso = olharX * 0.07 + Math.sin(t * 0.8) * 0.02;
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

      for (let k = 0; k < PEDACOS; k++) {
        const p = pedacos[k];
        const m = p.malha;
        if (!m) continue;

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
        m.position.set(jx, jy, 0);
        m.rotation.set(0, 0, a);
        if (p.entrada < 1) {
          p.entrada = Math.min(1, p.entrada + dt / 0.35);
          const e = Math.max(0, p.entrada);
          // Entrada suave, sem quique
          m.scale.setScalar(1 - Math.pow(1 - e, 3));
        }
        jx += Math.sin(a) * ALTURA_PEDACO;
        jy -= Math.cos(a) * ALTURA_PEDACO;
      }

      if (!reduzido) {
        posicionarConfete(t);
        posicionarLuzes(t);
      }

      // Ao rolar para fora do herói, a gravata sobe e se inclina
      pendulo.position.y = PIVO_Y + rolagem * 3.2;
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

      renderer.render(cena, camera);
    };

    // Só desenha quando o herói está na tela
    const observadorVista = new IntersectionObserver(([entrada]) => {
      renderer.setAnimationLoop(entrada.isIntersecting ? quadro : null);
      if (entrada.isIntersecting) relogio.getDelta();
    });
    observadorVista.observe(container);
    quadro();

    // Um empurrão de boas vindas, para mostrar que ela balança
    let empurrao: number | undefined;
    if (!reduzido) {
      empurrao = window.setTimeout(() => {
        velocidade += 1.6;
      }, 700);
    }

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
      descartaveis.forEach((g) => g.dispose());
      parede.geometry.dispose();
      (parede.material as THREE.Material).dispose();
      confete.dispose();
      faiscasMalha.dispose();
      luzes.dispose();
      matLuz.dispose();
      texturaDeLuz.dispose();
      matConfete.dispose();
      verniz.dispose();
      vernizLiso.dispose();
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

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="Gravata de seda champanhe, dividida em oito pedaços numerados, que balança e pode ser cortada"
    />
  );
});
