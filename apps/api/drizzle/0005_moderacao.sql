CREATE TYPE "public"."ai_challenge" AS ENUM('cumpre', 'nao_cumpre', 'nao_da_para_saber');--> statement-breakpoint
CREATE TYPE "public"."ai_decision" AS ENUM('aprovar', 'barrar');--> statement-breakpoint
CREATE TYPE "public"."moderation_mode" AS ENUM('padrinho', 'ia_padrinho', 'ia');--> statement-breakpoint
ALTER TYPE "public"."challenge_photo_status" ADD VALUE 'barrada';--> statement-breakpoint
CREATE TABLE "moderation_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer NOT NULL,
	"challenge_text" text NOT NULL,
	"ai_decision" "ai_decision" NOT NULL,
	"ai_reason" text,
	"padrinho_decision" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "ai_decision" "ai_decision";--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "ai_reason" text;--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "ai_challenge" "ai_challenge";--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "ai_checked_at" timestamp;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "moderation_mode" "moderation_mode" DEFAULT 'ia_padrinho' NOT NULL;--> statement-breakpoint
ALTER TABLE "moderation_feedback" ADD CONSTRAINT "moderation_feedback_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "moderation_feedback_event_idx" ON "moderation_feedback" USING btree ("event_id");