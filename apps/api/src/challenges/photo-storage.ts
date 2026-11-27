import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

/**
 * Onde as fotos dos desafios ficam guardadas. Em desenvolvimento, disco local
 * (PHOTOS_DIR, padrão ./uploads/fotos). Em produção a troca é por um
 * armazenamento de objetos (S3 ou R2) que implemente a mesma interface.
 */
export interface PhotoStorage {
  put(key: string, bytes: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

export const PHOTO_STORAGE = Symbol('PHOTO_STORAGE');

/** Chave no formato <eventId>/<nome>.<ext>, sem nada que suba de pasta. */
const KEY_PATTERN = /^\d+\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/;

export class LocalDiskPhotoStorage implements PhotoStorage {
  private readonly root: string;

  constructor(
    root = process.env.PHOTOS_DIR || join(process.cwd(), 'uploads', 'fotos'),
  ) {
    this.root = resolve(root);
  }

  private pathFor(key: string): string {
    if (!KEY_PATTERN.test(key))
      throw new Error(`chave de foto inválida: ${key}`);
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep))
      throw new Error('chave fora da pasta');
    return full;
  }

  async put(key: string, bytes: Buffer): Promise<void> {
    const full = this.pathFor(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, bytes);
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      return await readFile(this.pathFor(key));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw err;
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }
}

export function extensionFor(contentType: string): 'jpg' | 'png' | 'webp' {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}
