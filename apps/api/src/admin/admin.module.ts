import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DrawModule } from '../draw/draw.module';
import { EventsModule } from '../events/events.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [AuthModule, DrawModule, EventsModule],
  controllers: [AdminController],
})
export class AdminModule {}
