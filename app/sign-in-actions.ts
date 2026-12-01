"use server";

import { compare, hash } from "bcryptjs";
import { after } from "next/server";
import { queueDiscordEvent } from "@/lib/discord-queue";
import { and, eq, exists, isNull, lte, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { requireUser, throttle } from "@/lib/auth";
import { database } from "@/lib/db";
import { validatePassword } from "@/lib/password";
import { accountNameCooldownHours } from "@/lib/policy";
import {
  createRecoveryKey,
  hashRecoveryKey,
  recoveryCooldownMs,
} from "@/lib/recovery-key";
import { accountSessions, users } from "@/lib/schema";
import { liveAccountSession } from "@/lib/session-store";

const invalidRecovery =
  "The email address or recovery access key is invalid, or the key has already been used.";
const changedAccount = "Your sign-in details changed. Sign in again and retry.";

function recordSignInActivity(
  action: Parameters<typeof queueDiscordEvent>[0],
  actorId: string,
  occurredAt = new Date(),
) {
  after(() => queueDiscordEvent(action, actorId, occurredAt));
}

function activeSession(actor: Awaited<ReturnType<typeof requireUser>>) {
  return and(
    eq(users.id, actor.id),
    eq(users.active, true),
    eq(users.sessionVersion, actor.sessionVersion),
    exists(
      database()
        .select({ id: accountSessions.id })
        .from(accountSessions)
        .where(
          liveAccountSession(actor.sessionId, actor.id, actor.sessionVersion),
        ),
    ),
  );
}

async function run<T>(operation: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    if (error instanceof ActionError)
      return { ok: false, error: error.message };
    if (error instanceof z.ZodError)
      return {
        ok: false,
        error: error.issues[0]?.message ?? "Check the information you entered.",
      };
    // Database and hashing exceptions may contain sensitive query values.
    console.error("A sign-in options operation failed.");
    return {
      ok: false,
      error: "Unable to complete the request. Try again later.",
    };
  }
}

async function verifyCurrentPassword(password: string) {
  const actor = await requireUser();
  if (
    typeof password !== "string" ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  )
    throw new ActionError("Enter your current password.");
  await throttle(`verify-password:${actor.id}`, 5);
  const db = database();
  const current = activeSession(actor);
  const [credentials] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(current);
  if (!credentials || !(await compare(password, credentials.passwordHash))) {
    throw new ActionError("The current password is incorrect.");
  }
  // The same version must still be current when the write obtains the row lock.
  return { db, current };
}

export async function recoveryKeyStatus() {
  return run(async () => {
    const actor = await requireUser();
    const [key] = await database()
      .select({
        hasKey: sql<boolean>`${users.recoveryKeyHash} is not null`,
        generatedAt: users.recoveryKeyGeneratedAt,
      })
      .from(users)
      .where(activeSession(actor));
    if (!key) throw new ActionError(changedAccount);
    return {
      hasKey: key.hasKey,
      nextAt: key.generatedAt
        ? key.generatedAt.getTime() + recoveryCooldownMs
        : null,
    };
  });
}

export async function generateRecoveryKey() {
  return run(async () => {
    const current = activeSession(await requireUser());
    const db = database();
    const key = createRecoveryKey();
    // A conditional row update enforces the cooldown across simultaneous requests.
    const [updated] = await db
      .update(users)
      .set({
        recoveryKeyHash: hashRecoveryKey(key),
        recoveryKeyGeneratedAt: sql`now()`,
      })
      .where(
        and(
          current,
          or(
            isNull(users.recoveryKeyGeneratedAt),
            lte(users.recoveryKeyGeneratedAt, sql`now() - interval '24 hours'`),
          ),
        ),
      )
      .returning({ id: users.id, generatedAt: users.recoveryKeyGeneratedAt });
    if (!updated?.generatedAt) {
      const [actor] = await db
        .select({ id: users.id })
        .from(users)
        .where(current);
      throw new ActionError(
        actor
          ? "You can generate a recovery access key once every 24 hours."
          : changedAccount,
      );
    }
    recordSignInActivity(
      "Recovery key generated",
      updated.id,
      updated.generatedAt,
    );
    return { key, nextAt: updated.generatedAt.getTime() + recoveryCooldownMs };
  });
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
) {
  return run(async () => {
    validatePassword(newPassword);
    const { db, current } = await verifyCurrentPassword(currentPassword);
    if (newPassword === currentPassword)
      throw new ActionError(
        "Choose a password different from your current password.",
      );
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: await hash(newPassword, 12),
        sessionVersion: sql`${users.sessionVersion} + 1`,
      })
      .where(current)
      .returning({ id: users.id });
    if (!updated) throw new ActionError(changedAccount);
    recordSignInActivity("Account password changed", updated.id);
  });
}

export async function changeOwnName(input: string) {
  return run(async () => {
    const current = activeSession(await requireUser());
    const name = z
      .string()
      .trim()
      .min(2, "Enter at least 2 characters.")
      .max(100, "Your name can be up to 100 characters.")
      .regex(/^[^\p{Cc}\u2028\u2029]+$/u, "Enter your name on one line.")
      .parse(input);
    const db = database();
    const accountFields = {
      id: users.id,
      name: users.name,
      changedAt: users.nameChangedAt,
    };
    // PostgreSQL rechecks this predicate after acquiring the account row lock.
    const [changed] = await db
      .update(users)
      .set({ name, nameChangedAt: sql`now()` })
      .where(
        and(
          current,
          ne(users.name, name),
          or(
            isNull(users.nameChangedAt),
            lte(
              users.nameChangedAt,
              sql`now() - make_interval(hours => ${accountNameCooldownHours})`,
            ),
          ),
        ),
      )
      .returning(accountFields);

    const account =
      changed ?? (await db.select(accountFields).from(users).where(current))[0];
    if (!account) throw new ActionError(changedAccount);
    const nextAt = account.changedAt
      ? account.changedAt.getTime() + accountNameCooldownHours * 60 * 60 * 1000
      : null;
    if (changed) {
      recordSignInActivity(
        "Account display name changed",
        changed.id,
        changed.changedAt ?? undefined,
      );
      revalidatePath("/settings");
    }
    return { name: account.name, nextAt, changed: !!changed };
  });
}

export async function resetWithRecoveryKey(
  email: string,
  key: string,
  newPassword: string,
) {
  return run(async () => {
    const address = z
      .string()
      .trim()
      .max(254)
      .toLowerCase()
      .pipe(z.email("Enter a valid email address."))
      .parse(email);
    await throttle(`recover-password:${address}`, 5);
    const digest =
      typeof key === "string" && key.length <= 100
        ? hashRecoveryKey(key)
        : null;
    if (!digest) throw new ActionError(invalidRecovery);
    validatePassword(newPassword);
    const db = database();
    const matches = and(
      eq(users.email, address),
      eq(users.active, true),
      eq(users.recoveryKeyHash, digest),
    );
    const [account] = await db
      .select({ id: users.id, version: users.sessionVersion })
      .from(users)
      .where(matches);
    if (!account) throw new ActionError(invalidRecovery);
    // Match the same key again under the row lock and consume it in the password update.
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: await hash(newPassword, 12),
        recoveryKeyHash: null,
        sessionVersion: sql`${users.sessionVersion} + 1`,
      })
      .where(
        and(
          matches,
          eq(users.id, account.id),
          eq(users.sessionVersion, account.version),
        ),
      )
      .returning({ id: users.id });
    if (!updated) throw new ActionError(invalidRecovery);
    recordSignInActivity("Account recovered", updated.id);
  });
}
