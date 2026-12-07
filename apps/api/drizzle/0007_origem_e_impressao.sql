CREATE TYPE "public"."photo_source" AS ENUM('camera', 'galeria');--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "source" "photo_source" DEFAULT 'galeria' NOT NULL;--> statement-breakpoint
ALTER TABLE "challenge_photos" ADD COLUMN "image_hash" text;