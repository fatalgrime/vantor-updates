"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { publicAnnouncementsTag } from "@/lib/cache-tags";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { ActionError } from "@/lib/action-result";
import { database } from "@/lib/db";
import { canManageAnnouncements } from "@/lib/policy";
import { safeAction } from "@/lib/safe-action";
import { activity, announcements } from "@/lib/schema";
import { announcementTypes, safeAnnouncementLink } from "@/lib/announcement";

const targetSchema = z.object({
  id: z.uuid(),
  revision: z.number().int().nonnegative(),
});

const announcementSchema = z
  .object({
    target: targetSchema.optional(),
    title: z.string().trim().min(1).max(100),
    message: z.string().trim().min(1).max(600),
    status: z.enum(["draft", "published"]),
    dismissible: z.boolean(),
    type: z.enum(announcementTypes).default("information"),
    linkLabel: z.string().trim().max(48).default(""),
    linkUrl: z.string().trim().max(500).default(""),
  })
  .refine(
    ({ linkLabel, linkUrl }) =>
      (!linkLabel && !linkUrl) ||
      (!!linkLabel && !!safeAnnouncementLink(linkUrl)),
    {
      path: ["linkUrl"],
      message: "Enter a button label and an HTTPS or site-relative link.",
    },
  );

async function recordChange(
  actorId: string,
  change: SQL,
  action: string,
  status?: string,
) {
  // Write the announcement and activity together. A stale edit produces no activity row.
  const result = await database().execute(sql`
    WITH changed AS (${change})
    INSERT INTO ${activity} ("id", "userId", "action", "entityId", "snapshot")
    SELECT ${randomUUID()}, ${actorId}, ${action}, "id", ${status ? JSON.stringify({ status }) : null}
    FROM changed
    RETURNING "id"
  `);
  if (!result.rows.length)
    throw new ActionError(
      "This announcement changed or was removed. Close the dialog and try again.",
    );
  revalidateTag(publicAnnouncementsTag, { expire: 0 });
  revalidatePath("/", "layout");
}

export async function saveAnnouncement(input: unknown) {
  return safeAction("Save announcement", async (actor) => {
    if (!canManageAnnouncements(actor.role))
      throw new ActionError(
        "Only Super Administrators can manage site announcements.",
      );
    const {
      target,
      title,
      message,
      status,
      dismissible,
      type,
      linkLabel,
      linkUrl,
    } = announcementSchema.parse(input);
    const label = linkLabel || null;
    const url = safeAnnouncementLink(linkUrl);
    const publishedAt = status === "published" ? sql`now()` : sql`null`;
    const change = target
      ? sql`UPDATE ${announcements}
          SET "title" = ${title}, "message" = ${message}, "dismissible" = ${dismissible},
              "type" = ${type}, "link_label" = ${label}, "link_url" = ${url},
              "published_at" = ${status === "published" ? sql`coalesce("published_at", now())` : publishedAt},
              "updated_at" = now(), "revision" = "revision" + 1,
              "dismissal_revision" = "dismissal_revision" + CASE WHEN
                ("title", "message", "dismissible", "type", "link_label", "link_url")
                IS DISTINCT FROM (${title}::text, ${message}::text, ${dismissible}::boolean, ${type}::text, ${label}::text, ${url}::text)
                THEN 1 ELSE 0 END
          WHERE "id" = ${target.id} AND "revision" = ${target.revision}
          RETURNING "id"`
      : sql`INSERT INTO ${announcements} ("id", "title", "message", "published_at", "dismissible", "type", "link_label", "link_url")
          VALUES (${randomUUID()}, ${title}, ${message}, ${publishedAt}, ${dismissible}, ${type}, ${label}, ${url})
          RETURNING "id"`;
    await recordChange(actor.id, change, "Saved site announcement", status);
  });
}

export async function removeAnnouncement(input: unknown) {
  return safeAction("Remove announcement", async (actor) => {
    if (!canManageAnnouncements(actor.role))
      throw new ActionError(
        "Only Super Administrators can manage site announcements.",
      );
    const { id, revision } = targetSchema.parse(input);
    await recordChange(
      actor.id,
      sql`
      DELETE FROM ${announcements}
      WHERE "id" = ${id} AND "revision" = ${revision}
      RETURNING "id"
    `,
      "Removed site announcement",
    );
  });
}
