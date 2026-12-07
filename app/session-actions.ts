"use server";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { database } from "@/lib/db";
import { accountSessions } from "@/lib/schema";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { revokeAccountSessions } from "@/lib/session-store";
import type { SessionSummary } from "@/lib/session-display";

const requestSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.literal("single"),
    id: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.object({ scope: z.literal("others") }),
  z.object({ scope: z.literal("all") }),
]);

async function run<T>(operation: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    if (error instanceof ActionError)
      return { ok: false, error: error.message };
    if (error instanceof z.ZodError)
      return { ok: false, error: "Select a valid session action." };
    console.error("An account session operation failed.");
    return { ok: false, error: "Unable to manage sessions. Try again later." };
  }
}

export async function listSessions(): Promise<ActionResult<SessionSummary[]>> {
  return run(async () => {
    const actor = await requireUser();
    const rows = await database()
      .select({
        id: accountSessions.id,
        device: accountSessions.device,
        browser: accountSessions.browser,
        os: accountSessions.os,
        country: accountSessions.country,
        version: accountSessions.version,
        createdAt: accountSessions.createdAt,
        lastActiveAt: accountSessions.lastActiveAt,
        expiresAt: accountSessions.expiresAt,
        endedAt: accountSessions.endedAt,
      })
      .from(accountSessions)
      .where(eq(accountSessions.userId, actor.id))
      .orderBy(
        desc(accountSessions.lastActiveAt),
        desc(accountSessions.createdAt),
      );
    return rows
      .map(
        ({ createdAt, lastActiveAt, expiresAt, endedAt, version, ...row }) => {
          const current = row.id === actor.sessionId;
          const active =
            version === actor.sessionVersion &&
            !endedAt &&
            expiresAt > new Date();
          const status: SessionSummary["status"] = active
            ? "active"
            : endedAt
              ? "signed_out"
              : expiresAt <= new Date()
                ? "expired"
                : "invalidated";
          return {
            ...row,
            current,
            active,
            status,
            endedAt: endedAt?.toISOString() ?? null,
            createdAt: createdAt.toISOString(),
            lastActiveAt: lastActiveAt.toISOString(),
          };
        },
      )
      .sort((a, b) => Number(b.current) - Number(a.current));
  });
}

export async function endSessions(input: unknown) {
  return run(async () => {
    const actor = await requireUser();
    const request = requestSchema.parse(input);
    const target = request.scope === "single" ? request.id : undefined;
    const ended = await revokeAccountSessions(
      actor.id,
      actor.sessionId,
      request.scope,
      target,
    );
    return {
      ended,
      signedOut:
        ended && (request.scope === "all" || target === actor.sessionId),
    };
  });
}
