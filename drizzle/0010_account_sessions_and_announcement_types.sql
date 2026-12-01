CREATE TABLE "account_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"version" integer NOT NULL,
	"device" text NOT NULL,
	"browser" text,
	"os" text,
	"country" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_active_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "type" text DEFAULT 'information' NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "link_label" text;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "link_url" text;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "dismissal_revision" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "account_sessions" ADD CONSTRAINT "account_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_sessions_user_version_expiry" ON "account_sessions" USING btree ("user_id","version","expires_at");