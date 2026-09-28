CREATE TABLE "gift_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anon_id" text NOT NULL,
	"draft_id" uuid,
	"gift_id" uuid,
	"mime" text DEFAULT 'image/jpeg' NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gift_photos" ADD CONSTRAINT "gift_photos_gift_id_gifts_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gifts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gift_photos_gift_idx" ON "gift_photos" USING btree ("gift_id");--> statement-breakpoint
CREATE INDEX "gift_photos_draft_idx" ON "gift_photos" USING btree ("draft_id");--> statement-breakpoint
CREATE INDEX "gift_photos_created_idx" ON "gift_photos" USING btree ("created_at");