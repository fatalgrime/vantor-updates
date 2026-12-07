ALTER TABLE "account_sessions" ADD COLUMN "ended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "account_sessions" ADD COLUMN "end_reason" text;--> statement-breakpoint
CREATE INDEX "account_sessions_user_created" ON "account_sessions" USING btree ("user_id","created_at");
