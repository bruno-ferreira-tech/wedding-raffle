import sharp from 'sharp';
import { HASH_COLS, HASH_ROWS, differenceHash } from './challenge-rules';

/**
 * Impressão digital visual da foto (dHash), para recusar a mesma imagem
 * enviada de novo. Gira pela orientação gravada, reduz a 9x8 em cinza e
 * compara vizinhos. Se a imagem não abrir, devolve null: o envio segue sem
 * a checagem, nunca é bloqueado por isso.
 */
export async function imageHash(bytes: Buffer): Promise<string | null> {
  try {
    const gray = await sharp(bytes)
      .rotate()
      .greyscale()
      .resize(HASH_COLS, HASH_ROWS, { fit: 'fill' })
      .raw()
      .toBuffer();
    return differenceHash(gray);
  } catch {
    return null;
  }
}
