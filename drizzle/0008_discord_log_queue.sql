CREATE TABLE "discord_log_queue" (
	"id" text PRIMARY KEY NOT NULL,
	"generation" text NOT NULL,
	"action" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "discord_log_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"generation" text NOT NULL,
	"secret" text,
	"fingerprint" text,
	"lease" text,
	"in_flight" text[],
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"uncertain_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"blocked" boolean DEFAULT false NOT NULL,
	"last_delivered_at" timestamp with time zone,
	"last_error_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "discord_log_queue_generation_time" ON "discord_log_queue" USING btree ("generation","queued_at","id");
--> statement-breakpoint
CREATE FUNCTION public.queue_discord_audit_event() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog
AS $$
BEGIN
  WITH destination AS (
    SELECT "generation" FROM public.discord_log_settings
    WHERE "id" = 'default' AND "secret" IS NOT NULL
    FOR SHARE
  ), events AS (
    SELECT DISTINCT ON ("action", "userId", "entityId", "createdAt")
      "id", "action", "createdAt"
    FROM new_activity
    ORDER BY "action", "userId", "entityId", "createdAt", "id"
  )
  INSERT INTO public.discord_log_queue ("id", "generation", "action", "created_at")
  SELECT events."id", destination."generation", events."action", events."createdAt"
  FROM destination CROSS JOIN events
  ON CONFLICT ("id") DO NOTHING;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "queue_discord_activity"
AFTER INSERT ON "activity"
REFERENCING NEW TABLE AS new_activity
FOR EACH STATEMENT EXECUTE FUNCTION public.queue_discord_audit_event();
