import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { timingSafeEqual } from 'node:crypto';
import type { Response } from 'express';
import { COUPLE_SESSION_COOKIE, SESSION_TTL_MS } from './couple-session';
import { CoupleAuthService, type CoupleUserDto } from './couple-auth.service';
import { CoupleGuard, type AuthenticatedCoupleRequest } from './couple.guard';
import {
  ROLE_SESSION_TTL_MS,
  SESSION_COOKIE_NAME,
  createSessionCookie,
  sessionCookieOptions,
  type SessionRole,
} from './session';

type LoginBody = {
  password?: unknown;
};

function requireEnvPassword(
  name: 'PADRINHO_PASSWORD' | 'ADMIN_PASSWORD',
): string {
  const value = process.env[name];
  if (!value) {
    throw new UnauthorizedException();
  }
  return value;
}

function passwordsMatch(provided: unknown, expected: string): boolean {
  if (typeof provided !== 'string' || provided.length > 200) {
    return false;
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

/** Login e cadastro: limite apertado por IP contra força bruta. */
const AUTH_LIMIT = { default: { limit: 20, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly coupleAuth: CoupleAuthService) {}

  @Post('register')
  @Throttle(AUTH_LIMIT)
  async registerCouple(
    @Body() body: { name?: unknown; email?: unknown; password?: unknown },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true; user: CoupleUserDto }> {
    const result = await this.coupleAuth.register(body ?? {});
    res.cookie(
      COUPLE_SESSION_COOKIE,
      result.token,
      sessionCookieOptions(SESSION_TTL_MS),
    );
    return { ok: true, user: result.user };
  }

  @Post('login')
  @Throttle(AUTH_LIMIT)
  async loginCouple(
    @Body() body: { email?: unknown; password?: unknown },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true; user: CoupleUserDto }> {
    const result = await this.coupleAuth.login(body ?? {});
    res.cookie(
      COUPLE_SESSION_COOKIE,
      result.token,
      sessionCookieOptions(SESSION_TTL_MS),
    );
    return { ok: true, user: result.user };
  }

  @Get('me')
  @UseGuards(CoupleGuard)
  async getMe(
    @Req() req: AuthenticatedCoupleRequest,
  ): Promise<{ ok: true; user: CoupleUserDto }> {
    const user = await this.coupleAuth.getProfile(req.user.userId);
    return { ok: true, user };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(COUPLE_SESSION_COOKIE, { path: '/' });
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Post('padrinho')
  @Throttle(AUTH_LIMIT)
  loginPadrinho(
    @Body() body: LoginBody,
    @Res({ passthrough: true }) res: Response,
  ): { ok: true } {
    return this.login(
      body,
      'padrinho',
      requireEnvPassword('PADRINHO_PASSWORD'),
      res,
    );
  }

  @Post('admin')
  @Throttle(AUTH_LIMIT)
  loginAdmin(
    @Body() body: LoginBody,
    @Res({ passthrough: true }) res: Response,
  ): { ok: true } {
    return this.login(body, 'admin', requireEnvPassword('ADMIN_PASSWORD'), res);
  }

  private login(
    body: LoginBody,
    role: SessionRole,
    expectedPassword: string,
    res: Response,
  ): { ok: true } {
    if (!passwordsMatch(body?.password, expectedPassword)) {
      throw new UnauthorizedException();
    }

    res.cookie(
      SESSION_COOKIE_NAME,
      createSessionCookie(role),
      sessionCookieOptions(ROLE_SESSION_TTL_MS),
    );
    return { ok: true };
  }
}
