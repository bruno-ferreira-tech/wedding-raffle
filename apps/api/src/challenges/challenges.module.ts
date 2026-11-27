import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { ChallengesCoreModule } from './challenges-core.module';
import { ChallengesController } from './challenges.controller';

/** Desafios da festa: rotas do convidado, do padrinho, do telão e do painel. */
@Module({
  imports: [ChallengesCoreModule, EventsModule],
  controllers: [ChallengesController],
})
export class ChallengesModule {}
