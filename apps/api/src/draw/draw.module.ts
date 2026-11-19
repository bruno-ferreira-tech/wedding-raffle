import { Module } from '@nestjs/common';
import { DrawService } from './draw.service';

@Module({
  providers: [DrawService],
  exports: [DrawService],
})
export class DrawModule {}
