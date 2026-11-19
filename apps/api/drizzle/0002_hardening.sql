ALTER TYPE "public"."order_status" ADD VALUE 'refund_required';--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "status_reason" text;--> statement-breakpoint
CREATE UNIQUE INDEX "draw_results_event_prize_uq" ON "draw_results" USING btree ("event_id","prize_index");--> statement-breakpoint
CREATE UNIQUE INDEX "draw_results_event_number_uq" ON "draw_results" USING btree ("event_id","number_id");--> statement-breakpoint
CREATE INDEX "event_prizes_event_id_idx" ON "event_prizes" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "events_user_id_idx" ON "events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "orders_event_status_idx" ON "orders" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "orders_status_expires_idx" ON "orders" USING btree ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_provider_charge_id_uq" ON "orders" USING btree ("provider_charge_id");--> statement-breakpoint
CREATE INDEX "payouts_event_id_idx" ON "payouts" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "raffle_numbers_event_status_idx" ON "raffle_numbers" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "raffle_numbers_order_id_idx" ON "raffle_numbers" USING btree ("order_id");