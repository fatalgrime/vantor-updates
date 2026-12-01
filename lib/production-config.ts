type ProductionEnvironment = Partial<
  Record<
    "DATABASE_URL" | "NEXTAUTH_URL" | "NEXTAUTH_SECRET" | "CRON_SECRET",
    string
  >
>;

/** Return actionable errors without ever including credentials in output. */
export function productionConfigErrors(env: ProductionEnvironment) {
  const errors: string[] = [];
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname ||
      !url.username ||
      !url.password ||
      !url.pathname.slice(1)
    )
      throw new Error();
    if (url.searchParams.get("sslmode") === "disable")
      errors.push("DATABASE_URL must not disable SSL in production.");
  } catch {
    errors.push(
      "DATABASE_URL must be a PostgreSQL connection URL with credentials and a database name.",
    );
  }
  try {
    const url = new URL(env.NEXTAUTH_URL ?? "");
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      throw new Error();
  } catch {
    errors.push(
      "NEXTAUTH_URL must be the public HTTPS origin, without a path, query, or credentials.",
    );
  }
  if (Buffer.byteLength(env.NEXTAUTH_SECRET ?? "", "utf8") < 32)
    errors.push(
      "NEXTAUTH_SECRET must contain at least 32 bytes; use a cryptographically random secret.",
    );
  if (env.CRON_SECRET && Buffer.byteLength(env.CRON_SECRET, "utf8") < 32)
    errors.push(
      "CRON_SECRET must contain at least 32 bytes when Discord delivery is enabled.",
    );
  return errors;
}
