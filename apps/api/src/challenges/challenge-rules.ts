import { randomInt } from 'node:crypto';
import { cleanText } from '../common/text';

/** Regras puras dos desafios da festa (apps/web/guia/telas/desafios.md). */

export const CHALLENGE_TEXT_MAX = 60;
export const CHALLENGES_MAX = 12;
export const GUEST_NAME_MAX = 60;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const BONUS_CAP_MAX_PERCENT = 20;

export const DEFAULT_CHALLENGES: Array<{ text: string; active: boolean }> = [
  { text: 'Uma foto com a noiva', active: true },
  { text: 'Uma foto com o noivo', active: true },
  { text: 'Um brinde com alguém que você conheceu hoje', active: true },
  { text: 'A pior dança da pista', active: true },
  { text: 'A mesa inteira numa foto só', active: false },
  { text: 'Alguém usando um pedaço da gravata', active: false },
];

/** Quantos pedaços bônus a festa pode dar no total. */
export function bonusCap(totalNumbers: number, percent: number): number {
  return Math.floor((totalNumbers * percent) / 100);
}

export function parseBonusCapPercent(value: unknown): number {
  const n =
    typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (
    typeof n !== 'number' ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > BONUS_CAP_MAX_PERCENT
  ) {
    throw new Error(`O teto de bônus vai de 0 a ${BONUS_CAP_MAX_PERCENT}%.`);
  }
  return n;
}

export type BonusStatus = 'livre' | 'reservado' | 'usado';

/**
 * Um bônus reservado num pedido que não foi pago volta a valer. O estado é
 * derivado na hora do uso, assim a expiração de pedidos não precisa saber de
 * bônus.
 */
export function bonusUsable(
  credit: { status: BonusStatus },
  reservedOrderStatus: string | null,
): boolean {
  if (credit.status === 'livre') return true;
  if (credit.status === 'usado') return false;
  return reservedOrderStatus !== 'pending' && reservedOrderStatus !== 'paid';
}

/** Sem I e O, que se confundem com 1 e 0 quando o convidado digita. */
export const BONUS_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateBonusCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += BONUS_CODE_ALPHABET[randomInt(BONUS_CODE_ALPHABET.length)];
  }
  return out;
}

export function normalizeBonusCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.toUpperCase().replace(/[^A-Z]/g, '');
  return code.length === 6 ? code : null;
}

export type ChallengeInput = {
  id: number | undefined;
  text: string;
  active: boolean;
  position: number;
};

export function parseChallengeList(value: unknown): ChallengeInput[] {
  if (!Array.isArray(value)) {
    throw new Error('Lista de desafios inválida.');
  }
  if (value.length > CHALLENGES_MAX) {
    throw new Error(`No máximo ${CHALLENGES_MAX} desafios.`);
  }
  return value.map((raw, position) => {
    const item = (raw ?? {}) as Record<string, unknown>;
    const text = cleanText(item.text, CHALLENGE_TEXT_MAX + 1);
    if (!text) throw new Error('Todo desafio precisa de um texto.');
    if (text.length > CHALLENGE_TEXT_MAX) {
      throw new Error(`Desafio com mais de ${CHALLENGE_TEXT_MAX} caracteres.`);
    }
    const id =
      typeof item.id === 'number' && Number.isInteger(item.id) && item.id > 0
        ? item.id
        : undefined;
    return { id, text, active: item.active !== false, position };
  });
}

export type PhotoUpload = {
  challengeId: number;
  guestName: string;
  deviceId: string;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  bytes: Buffer;
  source: PhotoSource;
};

export type PhotoSource = 'camera' | 'galeria';

/** O tipo vem dos primeiros bytes, não do que o cliente declara. */
function sniffImage(bytes: Buffer): PhotoUpload['contentType'] | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('latin1') === 'RIFF' &&
    bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Imagem em base64 (com ou sem o prefixo data:). Confere o tamanho antes e
 * depois de decodificar e descobre o tipo pelos primeiros bytes.
 */
export function parseImageData(value: unknown): {
  bytes: Buffer;
  contentType: PhotoUpload['contentType'];
} {
  if (typeof value !== 'string' || value === '') {
    throw new Error('Envie uma imagem.');
  }
  const base64 = value.replace(/^data:[^;,]*;base64,/, '');
  // Corta antes de decodificar: base64 ocupa 4/3 do tamanho real.
  if (base64.length > Math.ceil((PHOTO_MAX_BYTES * 4) / 3) + 4) {
    throw new Error('Foto grande demais. O limite é 5 MB.');
  }
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length > PHOTO_MAX_BYTES) {
    throw new Error('Foto grande demais. O limite é 5 MB.');
  }
  const contentType = sniffImage(bytes);
  if (!contentType)
    throw new Error('O arquivo não é uma imagem JPEG, PNG ou WebP.');
  return { bytes, contentType };
}

export function parsePhotoUpload(value: unknown): PhotoUpload {
  const body = (value ?? {}) as Record<string, unknown>;

  const challengeId = Number(body.challengeId);
  if (!Number.isInteger(challengeId) || challengeId < 1) {
    throw new Error('Desafio inválido.');
  }

  const guestName = cleanText(body.guestName, GUEST_NAME_MAX);
  if (!guestName) throw new Error('Informe seu nome.');

  const deviceId = typeof body.deviceId === 'string' ? body.deviceId : '';
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(deviceId)) {
    throw new Error('Celular não identificado. Recarregue a página.');
  }

  const { bytes, contentType } = parseImageData(body.image);

  // Só "camera" conta como câmera; qualquer outra coisa (ou nada) é galeria.
  const source: PhotoSource = body.source === 'camera' ? 'camera' : 'galeria';

  return { challengeId, guestName, deviceId, contentType, bytes, source };
}

// --- Foto repetida -----------------------------------------------------------

/** Lado da grade do dHash: 9 colunas por 8 linhas de cinza dão 64 bits. */
export const HASH_COLS = 9;
export const HASH_ROWS = 8;
/**
 * Até quantos bits de diferença ainda é "a mesma foto". Recompressão, redução
 * e um corte leve mudam poucos bits; duas fotos diferentes da mesma cena
 * costumam passar de 10.
 */
export const DUPLICATE_MAX_DISTANCE = 5;

/**
 * dHash: em cada linha, cada pixel é comparado com o vizinho da direita.
 * Recebe 9x8 tons de cinza (0 a 255) e devolve 16 dígitos hex.
 */
export function differenceHash(gray: ArrayLike<number>): string {
  if (gray.length !== HASH_COLS * HASH_ROWS) {
    throw new Error('A grade do hash precisa ter 9x8 pixels.');
  }
  let hex = '';
  for (let row = 0; row < HASH_ROWS; row++) {
    let byte = 0;
    for (let col = 0; col < HASH_COLS - 1; col++) {
      const i = row * HASH_COLS + col;
      byte = (byte << 1) | (gray[i] > gray[i + 1] ? 1 : 0);
    }
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

/** Quantos bits diferem entre dois hashes hex do mesmo tamanho. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      total += x & 1;
      x >>= 1;
    }
  }
  return total;
}

/** A foto nova é igual (ou quase) a alguma já enviada? */
export function isDuplicate(hash: string, existing: Iterable<string>): boolean {
  for (const other of existing) {
    if (hammingDistance(hash, other) <= DUPLICATE_MAX_DISTANCE) return true;
  }
  return false;
}
