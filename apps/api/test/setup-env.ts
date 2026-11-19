/**
 * Ambiente fixo dos testes e2e. Roda antes de cada arquivo de teste e antes
 * de qualquer import do app (o cliente do banco lê o env ao carregar).
 */
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'segredo-dos-testes-e2e-com-mais-de-32-caracteres';
process.env.PAYMENT_PROVIDER = 'fake';
process.env.ADMIN_PASSWORD = 'admin-e2e';
process.env.PADRINHO_PASSWORD = 'padrinho-e2e';
// Os testes simulam convidados em IPs diferentes via X-Forwarded-For.
process.env.TRUST_PROXY = 'true';
// A rotina de 30 s não interfere nos cenários; os testes chamam o que precisam.
process.env.DISABLE_ORDER_MAINTENANCE = 'true';
process.env.DEFAULT_EVENT_ID = '1';
process.env.REQUIRE_ORDER_TOKEN = 'false';

// DATABASE_URL vem do global-setup (Postgres descartável) ou de TEST_DATABASE_URL.
const url = process.env.E2E_DATABASE_URL;
if (!url) {
  throw new Error('E2E_DATABASE_URL não definido: rode pelo npm run test:e2e');
}
process.env.DATABASE_URL = url;
