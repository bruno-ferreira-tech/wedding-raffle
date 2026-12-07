-- Isolamento entre casamentos garantido pelo banco, não só pelo código.

-- 1. Sem casamento padrão: insert sem event_id passa a dar erro em vez de cair
--    em silêncio no casamento 1.
ALTER TABLE "draw_results" ALTER COLUMN "event_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "event_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "raffle_numbers" ALTER COLUMN "event_id" DROP DEFAULT;--> statement-breakpoint

-- 2. Alvo das chaves compostas. Vem antes delas: o Postgres exige a regra de
--    unicidade antes de aceitar uma chave estrangeira que aponte para ela.
ALTER TABLE "orders" ADD CONSTRAINT "orders_id_event_uq" UNIQUE("id","event_id");--> statement-breakpoint

-- 3. Limpeza segura: número LIVRE que ainda guarda o id de um pedido que não
--    existe (ou é de outro casamento) só perde essa referência solta. Número
--    reservado ou pago nessa situação NÃO é tocado: se existir, a chave abaixo
--    falha de propósito, porque isso seria mistura real entre casamentos e
--    precisa ser olhado por uma pessoa.
UPDATE "raffle_numbers" rn
SET "order_id" = NULL
WHERE rn."order_id" IS NOT NULL
  AND rn."status" = 'disponivel'
  AND NOT EXISTS (
    SELECT 1 FROM "orders" o
    WHERE o."id" = rn."order_id" AND o."event_id" = rn."event_id"
  );--> statement-breakpoint

-- 4. Número só pode apontar para pedido do MESMO casamento.
ALTER TABLE "raffle_numbers" ADD CONSTRAINT "raffle_numbers_order_event_fk" FOREIGN KEY ("order_id","event_id") REFERENCES "public"."orders"("id","event_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint

-- 5. Número sorteado tem que existir na cartela do MESMO casamento.
ALTER TABLE "draw_results" ADD CONSTRAINT "draw_results_number_event_fk" FOREIGN KEY ("event_id","number_id") REFERENCES "public"."raffle_numbers"("event_id","id") ON DELETE no action ON UPDATE no action;
