import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';

@Controller()
@SkipThrottle()
export class AppController {
  @Get('health')
  getHealth(): { ok: true } {
    return { ok: true };
  }
}
