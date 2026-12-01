"use server";

import { createHash, randomUUID } from "node:crypto";
import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth";
import { database } from "@/lib/db";
import { sealDiscordSecret } from "@/lib/discord-secret";
import { discordWebhook } from "@/lib/discord-webhook";
import { canConfigureDiscordLogs } from "@/lib/policy";
import {
  discordLogQueue as queue,
  discordLogSettings as settings,
} from "@/lib/schema";

const settingsId = "default";

async function withDiscordAccess<T>(
  operation: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    if (!canConfigureDiscordLogs(await requireUser()))
      throw new ActionError("You do not have access to Discord settings.");
    return { ok: true, value: await operation() };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof ActionError
          ? error.message
          : "Discord settings are unavailable. Try again later.",
    };
  }
}

export async function readDiscordLogs() {
  return withDiscordAccess(async () => {
    const [status] = await database()
      .select({
        configured: sql<boolean>`${settings.secret} is not null`,
        blocked: settings.blocked,
        nextAt: settings.nextAttemptAt,
        lastDeliveredAt: settings.lastDeliveredAt,
        lastErrorAt: settings.lastErrorAt,
        lastError: settings.error,
        uncertainCount: settings.uncertainCount,
        pending: sql<number>`(select count(*)::int from ${queue} where ${queue.generation} = ${settings.generation})`,
      })
      .from(settings)
      .where(eq(settings.id, settingsId));
    return {
      configured: status?.configured ?? false,
      blocked: status?.blocked ?? false,
      nextAt: status?.nextAt ?? null,
      lastDeliveredAt: status?.lastDeliveredAt ?? null,
      lastErrorAt: status?.lastErrorAt ?? null,
      lastError: status?.lastError ?? null,
      pending: status?.pending ?? 0,
      uncertainCount: status?.uncertainCount ?? 0,
      workerAvailable: Boolean(process.env.CRON_SECRET),
    };
  });
}

async function configureDiscord(
  secret: string | null,
  fingerprint: string | null,
) {
  const db = database();
  const [current] = await db
    .select({ fingerprint: settings.fingerprint, error: settings.error })
    .from(settings)
    .where(eq(settings.id, settingsId));
  if (
    (current?.fingerprint ?? null) === fingerprint &&
    current?.error !== "invalid_secret"
  )
    return;

  const generation = randomUUID();
  const changes = {
    generation,
    secret,
    fingerprint,
    blocked: false,
    failures: 0,
    lease: null,
    inFlight: null,
    error: null,
    lastErrorAt: null,
    lastDeliveredAt: null,
    uncertainCount: 0,
  };
  const [changed] = await db.batch([
    db
      .insert(settings)
      .values({ id: settingsId, ...changes })
      .onConflictDoUpdate({
        target: settings.id,
        set: changes,
        setWhere: or(
          isNull(settings.lease),
          lte(settings.nextAttemptAt, sql`now()`),
        ),
      })
      .returning({ id: settings.id }),
    db
      .delete(queue)
      .where(
        and(
          sql`${queue.generation} <> ${generation}`,
          sql`exists (select 1 from ${settings} where ${settings.id} = ${settingsId} and ${settings.generation} = ${generation})`,
        ),
      ),
  ]);
  if (!changed.length)
    throw new ActionError(
      "A batch is currently being delivered. Try again in a moment.",
    );
}

export async function saveDiscordWebhook(input: unknown) {
  return withDiscordAccess(async () => {
    const webhook =
      typeof input === "string" && input.length <= 512
        ? discordWebhook(input)
        : null;
    if (!webhook) throw new ActionError("Enter a valid Discord webhook URL.");
    const secret =
      process.env.DISCORD_LOG_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET;
    if (!secret) throw new ActionError("Webhook encryption is unavailable.");
    webhook.search = "";
    const value = webhook.toString();
    const fingerprint = createHash("sha256").update(value).digest("hex");
    await configureDiscord(sealDiscordSecret(value, secret), fingerprint);
  });
}

export async function removeDiscordWebhook() {
  return withDiscordAccess(() => configureDiscord(null, null));
}
