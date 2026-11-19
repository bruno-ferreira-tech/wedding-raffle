import { Global, Module } from '@nestjs/common';
import { EventResolver } from './event-resolver.service';

@Global()
@Module({
  providers: [EventResolver],
  exports: [EventResolver],
})
export class CommonModule {}
