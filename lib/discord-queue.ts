import "server-only";

import { randomUUID } from "node:crypto";
import {
  and,
  asc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import { database } from "./db";
import { openDiscordSecret } from "./discord-secret";
import { deliverDiscordLog, discordWebhook } from "./discord-webhook";
import {
  discordBatchSize,
  discordBrandIcon,
  discordPayload,
  type discordSystemActions,
} from "./discord-embed";
import {
  discordLogQueue as queue,
  discordLogSettings as settings,
  activity,
  users,
} from "./schema";

export async function queueDiscordEvent(
  action: (typeof discordSystemActions)[number],
  actorId?: string,
  occurredAt = new Date(),
) {
  if (!process.env.DATABASE_URL) return;
  try {
    await database().execute(sql`
      INSERT INTO ${queue} ("id", "generation", "action", "actor_id", "created_at")
      SELECT ${randomUUID()}, "generation", ${action}, ${actorId ?? null}, ${occurredAt.toISOString()}::timestamptz FROM ${settings}
      WHERE "id" = 'default' AND "secret" IS NOT NULL FOR SHARE
    `);
  } catch {
    // A logging failure must never mask the underlying application result.
    console.error("Could not queue Discord activity.");
  }
}

type Destination = typeof settings.$inferSelect;
type DeliveryError =
  "rate_limited" | "unavailable" | "uncertain" | "blocked" | "invalid_secret";

async function settle(
  config: Destination,
  {
    error,
    delayMs,
    completed,
  }: { error: DeliveryError | null; delayMs: number; completed: boolean },
) {
  const isUncertain = error === "uncertain";
  const finished = completed || isUncertain;
  const ids = config.inFlight ?? [];
  await database().execute(sql`
    WITH settled AS (
      UPDATE ${settings}
      SET "lease" = NULL, "in_flight" = NULL,
          "next_attempt_at" = now() + ${delayMs}::double precision * interval '1 millisecond',
          "failures" = ${error ? config.failures + 1 : 0},
          "blocked" = ${error === "blocked" || error === "invalid_secret"},
          "error" = ${error},
          "last_error_at" = CASE WHEN ${error !== null} THEN now() ELSE "last_error_at" END,
          "last_delivered_at" = CASE WHEN ${completed} THEN now() ELSE "last_delivered_at" END,
          "uncertain_count" = "uncertain_count" + ${isUncertain ? ids.length : 0}
      WHERE "id" = ${config.id} AND "generation" = ${config.generation} AND "lease" = ${config.lease}
      RETURNING "generation"
    )
    DELETE FROM ${queue}
    USING settled
    WHERE ${queue.generation} = settled."generation"
      AND ${finished ? inArray(queue.id, ids) : sql`false`}
  `);
}

export async function drainDiscordLogs(request = fetch) {
  const db = database();
  const [config] = await db
    .select()
    .from(settings)
    .where(
      and(
        eq(settings.id, "default"),
        eq(settings.blocked, false),
        isNotNull(settings.secret),
        lte(settings.nextAttemptAt, sql`now()`),
      ),
    );
  if (!config?.secret) return;

  if (config.lease) {
    // The worker may have stopped after Discord accepted the batch.
    await settle(config, {
      error: "uncertain",
      delayMs: 30_000,
      completed: false,
    });
    return;
  }

  const actorId = sql<
    string | null
  >`coalesce(${queue.actorId}, ${activity.userId})`;
  const events = await db
    .select({
      id: queue.id,
      action: queue.action,
      createdAt: queue.createdAt,
      actorId,
      actorName: users.name,
      actorEmail: users.email,
      entityId: activity.entityId,
      companyId: activity.companyId,
      snapshot: activity.snapshot,
    })
    .from(queue)
    .leftJoin(activity, eq(activity.id, queue.id))
    .leftJoin(users, eq(users.id, actorId))
    .where(
      and(
        eq(queue.generation, config.generation),
        lte(queue.queuedAt, sql`now() - interval '5 seconds'`),
      ),
    )
    .orderBy(asc(queue.queuedAt), asc(queue.id))
    .limit(discordBatchSize);
  if (!events.length) return;

  const [claimed] = await db
    .update(settings)
    .set({
      lease: randomUUID(),
      inFlight: events.map(({ id }) => id),
      nextAttemptAt: sql`now() + interval '30 seconds'`,
    })
    .where(
      and(
        eq(settings.id, config.id),
        eq(settings.generation, config.generation),
        isNull(settings.lease),
        eq(settings.blocked, false),
        sql`date_trunc('milliseconds', ${settings.nextAttemptAt}) = ${config.nextAttemptAt.toISOString()}::timestamptz`,
        lte(settings.nextAttemptAt, sql`now()`),
      ),
    )
    .returning();
  if (!claimed) return;

  let webhook: URL | null = null;
  try {
    const key =
      process.env.DISCORD_LOG_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET;
    if (key && claimed.secret)
      webhook = discordWebhook(openDiscordSecret(claimed.secret, key));
  } catch {
    // Report a safe status instead of exposing crypto errors or credentials.
  }
  if (!webhook) {
    await settle(claimed, {
      error: "invalid_secret",
      delayMs: 0,
      completed: false,
    });
    return;
  }

  const payload = discordPayload(events, {
    includeEmails: process.env.DISCORD_LOG_INCLUDE_EMAILS === "true",
    iconUrl: discordBrandIcon(process.env.NEXTAUTH_URL),
  });
  const result = payload.embeds.length
    ? await deliverDiscordLog(webhook, payload, request)
    : ({ state: "sent", delayMs: 0 } as const);
  if (result.state === "sent") {
    await settle(claimed, {
      error: null,
      delayMs: result.delayMs,
      completed: true,
    });
    return;
  }
  const error = {
    limited: "rate_limited",
    failed: "unavailable",
    unknown: "uncertain",
    blocked: "blocked",
  }[result.state] as DeliveryError;
  const backoff = Math.min(
    3_600_000,
    5000 * 2 ** Math.min(config.failures, 10),
  );
  await settle(claimed, {
    error,
    delayMs: Math.max(result.delayMs, error === "blocked" ? 900_000 : backoff),
    completed: false,
  });
}
