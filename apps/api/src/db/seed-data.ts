import { sql } from 'drizzle-orm';
import { hashPassword } from '../auth/couple-session';
import { db } from './client';
import { eventState, events, raffleNumbers, users } from './schema';

const TOTAL_NUMBERS = 2000;

/**
 * Dados de demonstração idempotentes: usuário 1 (demo@corta-gravata.local /
 * demo123), evento 1 (slug demo) e a cartela 1..2000.
 */
export async function seedDemo(): Promise<void> {
  await db
    .insert(users)
    .values({
      id: 1,
      name: 'Noivos Demo',
      email: 'demo@corta-gravata.local',
      // O hash antigo estava em formato que o login não aceitava.
      passwordHash: hashPassword('demo123'),
      role: 'couple',
    })
    .onConflictDoNothing();

  await db
    .insert(events)
    .values({
      id: 1,
      userId: 1,
      slug: 'demo',
      title: 'Casamento Bruno & Carol',
      coupleNames: 'Bruno & Carol',
      themeId: 'champagne-navy',
      totalNumbers: TOTAL_NUMBERS,
      ticketPriceCents: 2000,
      padrinhoPin: '1234',
    })
    .onConflictDoNothing();

  const numbers = Array.from({ length: TOTAL_NUMBERS }, (_, i) => ({
    eventId: 1,
    id: i + 1,
  }));

  for (let i = 0; i < numbers.length; i += 1000) {
    await db
      .insert(raffleNumbers)
      .values(numbers.slice(i, i + 1000))
      .onConflictDoNothing();
  }
  await db.insert(eventState).values({ id: 1 }).onConflictDoNothing();

  // Sincroniza as sequências para os próximos ids não colidirem com os do seed.
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM "users"), 1));`,
  );
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('events', 'id'), COALESCE((SELECT MAX(id) FROM "events"), 1));`,
  );
}
