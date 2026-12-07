import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { CoupleAuthService } from './couple-auth.service';
import { CoupleGuard } from './couple.guard';
import { PadrinhoGuard } from './padrinho.guard';

@Module({
  controllers: [AuthController],
  providers: [PadrinhoGuard, CoupleAuthService, CoupleGuard],
  exports: [PadrinhoGuard, CoupleAuthService, CoupleGuard],
})
export class AuthModule {}
