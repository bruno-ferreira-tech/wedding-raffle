/*
 * Fanfarra de trompete para o novo Rei do PIX, sintetizada na hora (sem arquivo de áudio).
 * Notas: "tá-tá-tá TÁÁÁ" em Sol-Do-Mi-Sol, com a última sustentada e um acorde por baixo.
 * Navegadores só liberam som depois de um toque ou tecla na página; `prepararSom` espera por isso.
 */

let contexto: AudioContext | null = null;
let preparado = false;

function criar(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  contexto ??= new Ctor();
  return contexto;
}

/** Libera o áudio no primeiro toque/tecla. Devolve a função que desfaz os ouvintes. */
export function prepararSom(): () => void {
  if (preparado || typeof window === 'undefined') return () => undefined;
  const liberar = () => {
    const ctx = criar();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    preparado = true;
    desfazer();
  };
  const desfazer = () => {
    window.removeEventListener('pointerdown', liberar);
    window.removeEventListener('keydown', liberar);
  };
  window.addEventListener('pointerdown', liberar);
  window.addEventListener('keydown', liberar);
  return desfazer;
}

/** Uma nota de metal: serra suave + filtro que abre no ataque, com um leve vibrato. */
function nota(ctx: AudioContext, freq: number, inicio: number, duracao: number, volume: number) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filtro = ctx.createBiquadFilter();
  const ganho = ctx.createGain();
  const vibrato = ctx.createOscillator();
  const vibratoGanho = ctx.createGain();

  osc.type = 'sawtooth';
  osc2.type = 'square';
  osc.frequency.value = freq;
  osc2.frequency.value = freq * 1.003;
  vibrato.frequency.value = 5.5;
  vibratoGanho.gain.value = freq * 0.006;
  vibrato.connect(vibratoGanho);
  vibratoGanho.connect(osc.frequency);
  vibratoGanho.connect(osc2.frequency);

  filtro.type = 'lowpass';
  filtro.Q.value = 3;
  filtro.frequency.setValueAtTime(freq * 1.5, inicio);
  filtro.frequency.exponentialRampToValueAtTime(freq * 6, inicio + 0.06);
  filtro.frequency.exponentialRampToValueAtTime(freq * 3, inicio + duracao);

  ganho.gain.setValueAtTime(0.0001, inicio);
  ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.035);
  ganho.gain.setValueAtTime(volume * 0.85, inicio + Math.max(0.05, duracao - 0.12));
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);

  osc.connect(filtro);
  osc2.connect(filtro);
  filtro.connect(ganho);
  ganho.connect(ctx.destination);
  for (const o of [osc, osc2, vibrato]) {
    o.start(inicio);
    o.stop(inicio + duracao + 0.05);
  }
}

/** Toca a fanfarra. Sem som liberado pelo navegador, não faz nada (a animação segue normalmente). */
export function tocarFanfarra(): void {
  const ctx = criar();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
    if (ctx.state === 'suspended') return;
  }
  const t = ctx.currentTime + 0.05;
  const G4 = 392;
  const C5 = 523.25;
  const E5 = 659.25;
  const G5 = 784;
  const curta = 0.17;
  nota(ctx, G4, t, curta, 0.22);
  nota(ctx, G4, t + 0.2, curta, 0.22);
  nota(ctx, G4, t + 0.4, curta, 0.22);
  nota(ctx, C5, t + 0.6, 0.38, 0.26);
  nota(ctx, E5, t + 1.0, 0.2, 0.26);
  nota(ctx, G5, t + 1.25, 1.5, 0.3);
  // Acorde de apoio na nota final
  nota(ctx, C5, t + 1.25, 1.5, 0.12);
  nota(ctx, E5, t + 1.25, 1.5, 0.1);
}
