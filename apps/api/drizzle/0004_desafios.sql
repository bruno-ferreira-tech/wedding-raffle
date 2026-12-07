CREATE TYPE "public"."bonus_status" AS ENUM('livre', 'reservado', 'usado');--> statement-breakpoint
CREATE TYPE "public"."challenge_photo_status" AS ENUM('pendente', 'aprovada', 'recusada');--> statement-breakpoint
CREATE TABLE "bonus_credits" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"photo_id" integer NOT NULL,
	"code" text NOT NULL,
	"status" "bonus_status" DEFAULT 'livre' NOT NULL,
	"order_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"used_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "challenge_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"challenge_id" integer NOT NULL,
	"guest_name" text NOT NULL,
	"device_id" text NOT NULL,
	"file_key" text NOT NULL,
	"content_type" text NOT NULL,
	"status" "challenge_photo_status" DEFAULT 'pendente' NOT NULL,
	"public_token" text NOT NULL,
	"view_token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"decided_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "challenges" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"text" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "bonus_cap_percent" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "bonus_credit_id" integer;--> statement-breakpoint
ALTER TABLE "bonus_credits" ADD CONSTRAINT "bonus_credits_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bonus_credits" ADD CONSTRAINT "bonus_credits_photo_id_challenge_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."challenge_photos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD CONSTRAINT "challenge_photos_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD CONSTRAINT "challenge_photos_challenge_id_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bonus_credits_photo_uq" ON "bonus_credits" USING btree ("photo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bonus_credits_event_code_uq" ON "bonus_credits" USING btree ("event_id","code");--> statement-breakpoint
CREATE INDEX "challenge_photos_event_status_idx" ON "challenge_photos" USING btree ("event_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "challenge_photos_public_token_uq" ON "challenge_photos" USING btree ("public_token");--> statement-breakpoint
CREATE INDEX "challenges_event_idx" ON "challenges" USING btree ("event_id");