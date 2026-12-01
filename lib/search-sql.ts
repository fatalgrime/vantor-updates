import { sql, type SQLWrapper } from "drizzle-orm";

export function normalizedSearchText(...fields: SQLWrapper[]) {
  return sql`public.vantor_search_text(${sql.join(
    fields.map((field) => sql`coalesce(${field}, '')`),
    sql` || ' ' || `,
  )})`;
}
