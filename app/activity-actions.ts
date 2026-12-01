"use server";

import {
  and,
  desc,
  eq,
  gte,
  inArray,
  lt,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { database } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { activity, users } from "@/lib/schema";
import { activityDetails, activityFailures } from "@/lib/activity-details";
import type { ActionResult } from "@/lib/action-result";

const pageSize = 25;
const schema = z.object({
  outcome: z.enum(["all", "errors", "completed"]),
  companyId: z.string().max(100),
  from: z.union([z.literal(""), z.iso.date()]),
  to: z.union([z.literal(""), z.iso.date()]),
  cursor: z
    .object({
      at: z
        .string()
        .max(40)
        .refine((value) => Number.isFinite(Date.parse(value))),
      id: z.string().min(1).max(80),
    })
    .optional(),
});

type Cursor = { at: string; id: string };
export type ActivityFilters = Pick<
  z.infer<typeof schema>,
  "outcome" | "companyId" | "from" | "to"
>;
type ActivityItem = ReturnType<typeof activityDetails> & {
  id: string;
  action: string;
  actor: string | null;
  companyId: string | null;
  createdAt: Date;
};
export type ActivityPage = { items: ActivityItem[]; next: Cursor | null };

export async function readActivity(
  raw: unknown,
): Promise<ActionResult<ActivityPage>> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success)
    return { ok: false, error: "Check the activity filters and try again." };
  const { outcome, companyId, from, to, cursor } = parsed.data;
  if (from && to && from > to)
    return {
      ok: false,
      error: "The end date must be on or after the start date.",
    };

  try {
    const user = await currentUser();
    if (
      !user ||
      !["super_admin", "company_admin", "editor"].includes(user.role)
    ) {
      return {
        ok: false,
        error: "Sign in with a staff account to view activity.",
      };
    }
    const failures = Object.values(activityFailures);
    const errorCondition = inArray(activity.action, failures);
    const scope =
      user.role === "super_admin"
        ? undefined
        : or(
            and(
              inArray(activity.companyId, user.companyIds),
              notInArray(activity.action, failures),
            ),
            and(eq(activity.userId, user.id), errorCondition),
          );
    const endOfRange = to ? new Date(`${to}T00:00:00Z`) : null;
    if (endOfRange) endOfRange.setUTCDate(endOfRange.getUTCDate() + 1);
    const rows = await database()
      .select({
        id: activity.id,
        action: activity.action,
        actor: users.name,
        companyId: activity.companyId,
        createdAt: activity.createdAt,
        snapshot: activity.snapshot,
        // Keep database timestamp precision for stable pagination, even within one millisecond.
        cursorAt: sql<string>`${activity.createdAt}::text`,
      })
      .from(activity)
      .leftJoin(users, eq(users.id, activity.userId))
      .where(
        and(
          scope,
          companyId ? eq(activity.companyId, companyId) : undefined,
          outcome === "errors"
            ? errorCondition
            : outcome === "completed"
              ? notInArray(activity.action, failures)
              : undefined,
          from
            ? gte(activity.createdAt, new Date(`${from}T00:00:00Z`))
            : undefined,
          endOfRange ? lt(activity.createdAt, endOfRange) : undefined,
          cursor
            ? sql`(${activity.createdAt}, ${activity.id}) < (${cursor.at}::timestamptz, ${cursor.id}::text)`
            : undefined,
        ),
      )
      .orderBy(desc(activity.createdAt), desc(activity.id))
      .limit(pageSize + 1);
    const last = rows[pageSize - 1];
    return {
      ok: true,
      value: {
        items: rows
          .slice(0, pageSize)
          .map(({ snapshot, cursorAt: _, ...row }) => ({
            ...row,
            ...activityDetails(row.action, snapshot),
          })),
        next:
          rows.length > pageSize ? { at: last.cursorAt, id: last.id } : null,
      },
    };
  } catch {
    return {
      ok: false,
      error: "Activity could not be loaded. Please try again.",
    };
  }
}
