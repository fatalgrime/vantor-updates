ALTER TABLE "assets" ADD COLUMN "uploaded_by" text;--> statement-breakpoint
ALTER TABLE "entries" ADD COLUMN "image_ids" text[];--> statement-breakpoint
ALTER TABLE "assets" ADD CONSTRAINT "assets_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "assets" AS asset SET "uploaded_by" = upload."userId"
FROM (
  SELECT DISTINCT ON ("entityId") "entityId", "userId"
  FROM "activity"
  WHERE "action" = 'Uploaded image' AND "userId" IS NOT NULL
  ORDER BY "entityId", "createdAt", "id"
) AS upload WHERE asset."id" = upload."entityId";--> statement-breakpoint
CREATE INDEX "activity_created_id" ON "activity" USING btree ("createdAt","id");--> statement-breakpoint
CREATE INDEX "activity_company_created_id" ON "activity" USING btree ("companyId","createdAt","id");--> statement-breakpoint
CREATE INDEX "entry_image_ids" ON "entries" USING gin ("image_ids");--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE FUNCTION public.vantor_search_text(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = pg_catalog
AS $$
  SELECT btrim(regexp_replace(lower(regexp_replace(normalize(value, NFKD), U&'[\0300-\036F]', '', 'g')), '[^[:alnum:]]+', ' ', 'g'))
$$;--> statement-breakpoint
CREATE INDEX "entry_search_text" ON "entries" USING gin (public.vantor_search_text(coalesce("title", '') || ' ' || coalesce("summary", '') || ' ' || coalesce("category", '') || ' ' || coalesce("version", '') || ' ' || coalesce("body", '')) gin_trgm_ops);
