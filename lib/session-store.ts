import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { database } from "./db";
import { accountSessions, activity, users } from "./schema";
import { sessionRevocationActions } from "./session-display";

export function liveAccountSession(
  sessionId: string,
  userId: string,
  version: number,
) {
  return and(
    eq(accountSessions.id, sessionId),
    eq(accountSessions.userId, userId),
    eq(accountSessions.version, version),
    gt(accountSessions.expiresAt, sql`now()`),
  );
}

export async function revokeAccountSessions(
  userId: string,
  currentId: string,
  scope: keyof typeof sessionRevocationActions,
  targetId?: string,
) {
  const eligible = sql`EXISTS (
    SELECT 1 FROM ${accountSessions}
    WHERE "id" = ${currentId}
      AND "user_id" = ${users.id}
      AND "version" = ${users.sessionVersion}
      AND "expires_at" > now()
  )`;
  const change =
    scope === "all"
      ? sql`UPDATE ${users}
        SET "session_version" = "session_version" + 1
        WHERE ${users.id} = ${userId} AND ${users.active} AND ${eligible}
        RETURNING ${users.id}, ${users.sessionVersion}`
      : sql`DELETE FROM ${accountSessions}
        USING ${users}
        WHERE ${users.id} = ${userId} AND ${users.active} AND ${eligible}
          AND ${accountSessions.userId} = ${users.id}
          AND ${accountSessions.version} = ${users.sessionVersion}
          AND ${accountSessions.expiresAt} > now()
          AND ${
            scope === "single"
              ? sql`${accountSessions.id} = ${targetId}`
              : sql`${accountSessions.id} <> ${currentId}`
          }
        RETURNING ${accountSessions.id}`;
  // The activity insert also queues the Discord event through the existing database trigger.
  const cleanup =
    scope === "all"
      ? sql`, removed AS (
    DELETE FROM ${accountSessions} USING changed
    WHERE ${accountSessions.userId} = changed."id"
      AND ${accountSessions.version} < changed."session_version"
  )`
      : sql.empty();
  const result = await database().execute(sql`
    WITH changed AS (${change})${cleanup}
    INSERT INTO ${activity} ("id", "userId", "action")
    SELECT ${randomUUID()}, ${userId}, ${sessionRevocationActions[scope]}
    WHERE EXISTS (SELECT 1 FROM changed)
    RETURNING "id"
  `);
  return result.rows.length > 0;
}
