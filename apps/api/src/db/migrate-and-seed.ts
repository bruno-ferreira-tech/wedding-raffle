import 'dotenv/config';
import { runMigrations } from './migrate';

async function setup() {
  console.log('Aplicando migrações...');
  // Se a migração falhar, para aqui. Antes o erro era engolido e a API subia
  // com o schema desatualizado.
  await runMigrations();

  if (process.env.SKIP_SEED === 'true') {
    console.log('SKIP_SEED=true: sem dados de demonstração.');
    return;
  }

  // Importado depois: o cliente do banco só é criado se for semear.
  const { seedDemo } = await import('./seed-data.js');
  const { closeDb } = await import('./client.js');
  console.log(
    'Garantindo usuário, evento demo e 2000 números (idempotente)...',
  );
  await seedDemo();
  await closeDb();
  console.log('Banco pronto: evento 1 (demo) + raffle_numbers 1..2000.');
}

setup()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error('Falha ao preparar o banco:', err);
    process.exit(1);
  });
