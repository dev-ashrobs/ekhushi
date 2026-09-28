ALTER TABLE "gifts" ADD COLUMN "anon_id" text;--> statement-breakpoint
CREATE INDEX "gifts_anon_idx" ON "gifts" USING btree ("anon_id");