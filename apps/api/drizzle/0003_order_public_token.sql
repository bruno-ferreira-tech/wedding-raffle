ALTER TABLE "orders" ADD COLUMN "public_token" text;--> statement-breakpoint
-- Pedidos antigos ganham um token aleatório para continuarem acessíveis
-- quando REQUIRE_ORDER_TOKEN for ligado.
UPDATE "orders" SET "public_token" = md5(random()::text || clock_timestamp()::text || "id"::text) || md5(random()::text || "id"::text) WHERE "public_token" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "orders_public_token_uq" ON "orders" USING btree ("public_token");
