import { config } from "dotenv";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { companies, users } from "../lib/schema";
import { sampleCompanies } from "../lib/sample";
import { validatePassword } from "../lib/password";
import { ActionError } from "../lib/action-result";
config({ path: ".env.local" });
config();
async function seed() {
  const { DATABASE_URL, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
  if (!DATABASE_URL || !SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD)
    throw new ActionError(
      "Set DATABASE_URL, SEED_ADMIN_EMAIL, and SEED_ADMIN_PASSWORD in .env.local.",
    );
  validatePassword(SEED_ADMIN_PASSWORD);
  const email = SEED_ADMIN_EMAIL.trim().toLowerCase();
  if (!z.email().safeParse(email).success)
    throw new ActionError(
      "Set SEED_ADMIN_EMAIL to a complete email address, including the domain.",
    );
  const db = drizzle(DATABASE_URL);
  await db.insert(companies).values(sampleCompanies).onConflictDoNothing();
  const [existing] = await db
    .select({ role: users.role, active: users.active })
    .from(users)
    .where(eq(users.email, email));
  if (existing) {
    if (!existing.active || existing.role !== "super_admin") {
      throw new ActionError(
        "The seed email belongs to an existing account that is disabled or is not a Super Administrator. Use the staff dashboard to manage that account.",
      );
    }
    console.log(
      "The configured Super Administrator already exists. Use that account's current password.",
    );
    return;
  }
  const [created] = await db
    .insert(users)
    .values({
      id: randomUUID(),
      name: "Vantor Administrator",
      email,
      passwordHash: await hash(SEED_ADMIN_PASSWORD, 12),
      role: "super_admin",
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!created)
    throw new ActionError(
      "An account already exists for the seed email. Use its current credentials or manage it in the staff dashboard.",
    );
  console.log(
    "Created the configured Super Administrator. Sign in with the seed email and password.",
  );
}
seed().catch((e) => {
  if (e instanceof ActionError) console.error(e.message);
  else if (e instanceof z.ZodError)
    console.error(e.issues[0]?.message ?? "Check the seed configuration.");
  else
    console.error(
      "Database setup failed. Check the Neon connection and run the migrations before trying again.",
    );
  process.exitCode = 1;
});
