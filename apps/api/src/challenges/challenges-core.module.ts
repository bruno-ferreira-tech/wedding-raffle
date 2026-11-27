import { Module } from '@nestjs/common';
import { ChallengesService } from './challenges.service';
import { PHOTO_MODERATOR, createModerator } from './photo-moderator';
import { LocalDiskPhotoStorage, PHOTO_STORAGE } from './photo-storage';

/**
 * O serviço dos desafios, sem rotas. Fica num arquivo próprio porque os
 * pedidos importam este módulo para conferir o bônus, e o módulo com as rotas
 * importa os eventos, que importam os pedidos.
 */
@Module({
  providers: [
    ChallengesService,
    { provide: PHOTO_STORAGE, useFactory: () => new LocalDiskPhotoStorage() },
    { provide: PHOTO_MODERATOR, useFactory: () => createModerator() },
  ],
  exports: [ChallengesService],
})
export class ChallengesCoreModule {}
