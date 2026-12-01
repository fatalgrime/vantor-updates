CREATE TABLE "discord_delivery_limits" (
	"id" text PRIMARY KEY NOT NULL,
	"lease" text NOT NULL,
	"next_attempt_at" timestamp with time zone NOT NULL,
	"blocked" boolean DEFAULT false NOT NULL
);
