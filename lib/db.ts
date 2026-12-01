import "server-only";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";
export function database() {
  if (!process.env.DATABASE_URL)
    throw new Error(
      "Database is not configured. Set DATABASE_URL in .env.local.",
    );
  return drizzle(process.env.DATABASE_URL, { schema });
}
