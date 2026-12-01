ALTER TABLE "users" ADD COLUMN "recovery_key_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "recovery_key_generated_at" timestamp with time zone;