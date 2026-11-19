import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { findPgErrorCode } from '../common/all-exceptions.filter';
import { cleanText } from '../common/text';
import { DB, type Db } from '../db/db.module';
import { users } from '../db/schema';
import {
  MAX_PASSWORD_LENGTH,
  createCoupleSession,
  hashPasswordAsync,
  verifyPasswordAsync,
} from './couple-session';

export type CoupleUserDto = {
  id: number;
  name: string;
  email: string;
  role: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

function parsePassword(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_PASSWORD_LENGTH)
    return null;
  return value;
}

@Injectable()
export class CoupleAuthService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async register(input: {
    name?: unknown;
    email?: unknown;
    password?: unknown;
  }): Promise<{ token: string; user: CoupleUserDto }> {
    const name = cleanText(input?.name, 120);
    const email = parseEmail(input?.email);
    const password = parsePassword(input?.password);

    if (!name || !email || !password || password.length < 6) {
      throw new BadRequestException(
        'Nome, e-mail válido e senha (mínimo 6 caracteres) são obrigatórios.',
      );
    }

    const passwordHash = await hashPasswordAsync(password);

    let created;
    try {
      [created] = await this.db
        .insert(users)
        .values({ name, email, passwordHash, role: 'couple' })
        .returning();
    } catch (err) {
      // Índice único em email: cobre também dois cadastros simultâneos.
      if (findPgErrorCode(err) === '23505') {
        throw new ConflictException('Este e-mail já está cadastrado.');
      }
      throw err;
    }

    return {
      token: createCoupleSession(created.id, created.email),
      user: this.toDto(created),
    };
  }

  async login(input: {
    email?: unknown;
    password?: unknown;
  }): Promise<{ token: string; user: CoupleUserDto }> {
    const email = parseEmail(input?.email);
    const password = parsePassword(input?.password);

    if (!email || !password) {
      throw new BadRequestException('E-mail e senha são obrigatórios.');
    }

    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    // Roda o scrypt mesmo sem usuário, para o tempo de resposta não revelar
    // quais e-mails estão cadastrados.
    const ok = await verifyPasswordAsync(password, user?.passwordHash);
    if (!user || !ok) {
      throw new UnauthorizedException('E-mail ou senha incorretos.');
    }

    return {
      token: createCoupleSession(user.id, user.email),
      user: this.toDto(user),
    };
  }

  async getProfile(userId: number): Promise<CoupleUserDto> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('Usuário não encontrado.');
    }

    return this.toDto(user);
  }

  private toDto(user: typeof users.$inferSelect): CoupleUserDto {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }
}
