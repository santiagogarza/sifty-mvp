ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locale" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locale_picked" boolean DEFAULT false NOT NULL;