import 'dotenv/config';
import { closeDb } from './client';
import { seedDemo } from './seed-data';

seedDemo()
  .then(async () => {
    console.log(
      'Seed completo: usuário 1, evento 1 (slug: demo), números 1..2000 (idempotente).',
    );
    await closeDb();
    process.exit(0);
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
