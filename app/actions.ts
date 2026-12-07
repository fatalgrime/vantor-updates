"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { publicContentTag } from "@/lib/cache-tags";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { z } from "zod";
import { and, eq, sql, type SQLWrapper } from "drizzle-orm";
import { database } from "@/lib/db";
import {
  entries,
  companies,
  users,
  memberships,
  activity,
  assets,
} from "@/lib/schema";
import {
  categories,
  roles,
  canEdit,
  canManage,
  canResetStaffPassword,
} from "@/lib/policy";
import { validatePassword } from "@/lib/password";
import { ActionError } from "@/lib/action-result";
import {
  safeAction,
  type ActivityCompany,
  type StaffActor,
} from "@/lib/safe-action";
import { assetAccess, canReadAsset } from "@/lib/asset-access";
import { assetIdFromPath, markdownImageIds } from "@/lib/markdown-assets";
import {
  markdownLimit,
  maxImageBytes,
  maxUpdateImages,
} from "@/lib/markdown-editor";
import { optimizeImage } from "@/lib/optimize-image";
const entrySchema = z.object({
  id: z.string().optional(),
  updatedAt: z.iso.datetime().optional(),
  companyId: z.string().min(1),
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(10).max(500),
  body: z
    .string()
    .min(10)
    .max(markdownLimit)
    .refine(
      (body) => body.trim().length >= 10,
      "Enter at least 10 characters of content.",
    ),
  category: z.enum(categories),
  version: z.string().max(40),
  status: z.enum(["draft", "published", "scheduled"]),
  publishedAt: z.string(),
  featured: z.boolean(),
  pinned: z.boolean(),
});
function audit(
  userId: string,
  companyId: string | null,
  action: string,
  entityId: string,
  snapshot?: unknown,
) {
  return {
    id: randomUUID(),
    userId,
    companyId,
    action,
    entityId,
    snapshot: snapshot ? JSON.stringify(snapshot) : null,
  };
}

const staleUpdate =
  "This update changed or was removed. Reopen it to get the latest version.";

function entryVersion(id: string, version: string) {
  // The client receives a JavaScript Date, which has millisecond precision.
  return and(
    eq(entries.id, id),
    sql`date_trunc('milliseconds', ${entries.updatedAt}) = ${version}::timestamptz`,
  );
}

async function writeEntryChange(
  db: ReturnType<typeof database>,
  change: SQLWrapper,
  log: ReturnType<typeof audit>,
) {
  const result = await db.execute(sql`
    WITH changed AS (${change.getSQL()})
    INSERT INTO ${activity} ("id", "userId", "companyId", "action", "entityId", "snapshot")
    SELECT ${log.id}, ${log.userId}, ${log.companyId}, ${log.action}, ${log.entityId}, ${log.snapshot}
    FROM changed
    RETURNING "id"
  `);
  if (result.rows.length === 0) throw new ActionError(staleUpdate);
}

async function assertAvailableImages(ids: string[], actor: StaffActor) {
  if (ids.length > maxUpdateImages)
    throw new ActionError("An update can contain up to 50 different images.");
  const access = await Promise.all(ids.map(assetAccess));
  if (access.some((image) => !image || !canReadAsset(image, actor))) {
    throw new ActionError(
      "An image is unavailable. Remove it or upload it again before saving.",
    );
  }
}

async function saveEntryImpl(
  u: StaffActor,
  input: unknown,
  identifyCompany: ActivityCompany,
) {
  identifyCompany(
    z.object({ companyId: z.string().max(100) }).safeParse(input).data
      ?.companyId,
  );
  const { updatedAt: expectedVersion, ...d } = entrySchema.parse(input);
  if (!canEdit(u.role, u.companyIds.includes(d.companyId)))
    throw new ActionError("You do not have permission to edit this company.");
  const db = database();
  let old;
  if (d.id) {
    [old] = await db.select().from(entries).where(eq(entries.id, d.id));
    if (!old || old.companyId !== d.companyId)
      throw new ActionError(staleUpdate);
    if (old.updatedAt.toISOString() !== expectedVersion)
      throw new ActionError(staleUpdate);
  }
  if (
    u.role === "editor" &&
    (d.status !== "draft" || (old && old.status !== "draft"))
  )
    throw new ActionError(
      "Editors can save drafts. An administrator must publish changes.",
    );
  const publishedAt =
    d.status === "draft" ? null : new Date(d.publishedAt || Date.now());
  if (publishedAt && isNaN(publishedAt.getTime()))
    throw new ActionError("Choose a valid publication date.");
  if (
    d.status === "scheduled" &&
    (!d.publishedAt || publishedAt! <= new Date())
  )
    throw new ActionError("Choose a future publication date.");
  if (d.status === "published" && publishedAt! > new Date())
    throw new ActionError("Choose Scheduled to publish at a future time.");
  const imageIds = markdownImageIds(d.body);
  await assertAvailableImages(imageIds, u);
  const id = d.id ?? randomUUID();
  const values = {
    ...d,
    imageIds,
    id,
    slug:
      old?.slug ??
      `${d.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 80)}-${id.slice(0, 8)}`,
    publishedAt,
    updatedAt: new Date(
      Math.max(Date.now(), (old?.updatedAt.getTime() ?? 0) + 1),
    ),
    authorId: u.id,
  };
  const log = audit(
    u.id,
    d.companyId,
    old ? "Updated entry" : "Created entry",
    id,
    {
      before: old,
      after: values,
    },
  );
  if (old) {
    await writeEntryChange(
      db,
      db
        .update(entries)
        .set(values)
        .where(entryVersion(id, old.updatedAt.toISOString()))
        .returning({ id: entries.id }),
      log,
    );
  } else {
    await db.batch([
      db.insert(entries).values(values),
      db.insert(activity).values(log),
    ]);
  }
  revalidateTag(publicContentTag, { expire: 0 });
  revalidatePath("/", "layout");
  return { id };
}
async function deleteEntryImpl(
  u: StaffActor,
  input: unknown,
  identifyCompany: ActivityCompany,
) {
  const { id, updatedAt } = z
    .object({ id: z.string().min(1).max(100), updatedAt: z.iso.datetime() })
    .parse(input);
  const db = database();
  const [e] = await db.select().from(entries).where(eq(entries.id, id));
  if (!e || !canManage(u.role, u.companyIds.includes(e.companyId)))
    throw new ActionError("You do not have permission to delete this entry.");
  identifyCompany(e.companyId);
  if (e.updatedAt.toISOString() !== updatedAt)
    throw new ActionError(staleUpdate);
  await writeEntryChange(
    db,
    db
      .delete(entries)
      .where(entryVersion(id, updatedAt))
      .returning({ id: entries.id }),
    audit(u.id, e.companyId, "Deleted entry", id, e),
  );
  revalidateTag(publicContentTag, { expire: 0 });
  revalidatePath("/", "layout");
}
async function saveCompanyImpl(
  u: StaffActor,
  input: unknown,
  identifyCompany: ActivityCompany,
) {
  identifyCompany(
    z.object({ id: z.string().max(100).optional() }).safeParse(input).data?.id,
  );
  const d = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(100),
      slug: z
        .string()
        .regex(/^[a-z0-9-]+$/)
        .max(100),
      description: z.string().trim().min(5).max(500),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      initials: z.string().trim().min(1).max(3),
      logo: z.string().max(500).nullable(),
      robloxUrl: z
        .union([z.url(), z.literal(""), z.null()])
        .transform((value) => value || null)
        .refine(
          (value) => !value || /^https?:\/\//i.test(value),
          "Enter an http or https URL.",
        ),
      discordUrl: z
        .union([z.url(), z.literal(""), z.null()])
        .transform((value) => value || null)
        .refine(
          (value) => !value || /^https?:\/\//i.test(value),
          "Enter an http or https URL.",
        ),
    })
    .parse(input);
  if (!canManage(u.role, !!d.id && u.companyIds.includes(d.id)))
    throw new ActionError("Administrator access required.");
  if (!d.id && u.role !== "super_admin")
    throw new ActionError("Only super administrators can add companies.");
  if (d.logo) {
    const logoId = assetIdFromPath(d.logo);
    if (!logoId)
      throw new ActionError("Upload a logo using the image uploader.");
    await assertAvailableImages([logoId], u);
  }
  const id = d.id ?? randomUUID();
  const db = database();
  await db.batch([
    db
      .insert(companies)
      .values({ ...d, id })
      .onConflictDoUpdate({ target: companies.id, set: { ...d, id } }),
    db.insert(activity).values(audit(u.id, id, "Saved company", id, d)),
  ]);
  revalidateTag(publicContentTag, { expire: 0 });
  revalidatePath("/", "layout");
}
async function saveStaffImpl(u: StaffActor, input: unknown) {
  const d = z
    .object({
      id: z.string().optional(),
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().pipe(z.email()),
      role: z.enum(roles),
      companyIds: z.array(z.string()),
      password: z.string(),
      active: z.boolean(),
    })
    .parse(input);
  const db = database();
  const editingOwnAccount = d.id === u.id;
  let old: typeof users.$inferSelect | undefined;
  if (d.id) {
    [old] = await db.select().from(users).where(eq(users.id, d.id));
    if (!old) throw new ActionError("User not found.");
  }
  if (u.role !== "super_admin") {
    if (
      u.role !== "company_admin" ||
      !["editor", "viewer"].includes(d.role) ||
      d.companyIds.some((c) => !u.companyIds.includes(c)) ||
      !d.companyIds.length
    )
      throw new ActionError(
        "You may manage editors and viewers in your companies.",
      );
    if (old) {
      const ms = await db
        .select()
        .from(memberships)
        .where(eq(memberships.userId, old.id));
      if (
        !["editor", "viewer"].includes(old.role) ||
        !ms.length ||
        ms.some((m) => !u.companyIds.includes(m.companyId))
      )
        throw new ActionError("This user is outside your access.");
    }
  }
  if (editingOwnAccount && (d.role !== u.role || !d.active))
    throw new ActionError("You cannot remove your own administrator access.");
  if (old && d.password && !canResetStaffPassword(u.role))
    throw new ActionError(
      "Only Super Administrators can reset existing staff passwords.",
    );
  if (!old || d.password) validatePassword(d.password);
  const id = d.id ?? randomUUID();
  const values = {
    id,
    name: editingOwnAccount ? old!.name : d.name,
    email: d.email.trim().toLowerCase(),
    role: d.role,
    active: d.active,
    passwordHash: d.password ? await hash(d.password, 12) : old!.passwordHash,
    sessionVersion: (old?.sessionVersion ?? -1) + 1,
  };
  const write = db
    .insert(users)
    .values(values)
    .onConflictDoUpdate({
      target: users.id,
      set: {
        ...values,
        // Self-service name changes go through the cooldown in Preferences.
        name: editingOwnAccount ? sql`${users.name}` : values.name,
        passwordHash: d.password
          ? values.passwordHash
          : sql`${users.passwordHash}`,
        ...(d.password || !d.active || (old && old.email !== values.email)
          ? { recoveryKeyHash: null }
          : {}),
        sessionVersion: sql`${users.sessionVersion}+1`,
      },
    });
  const remove = db.delete(memberships).where(eq(memberships.userId, id));
  const history = db.insert(activity).values(
    (d.companyIds.length ? [...new Set(d.companyIds)] : [null]).map(
      (companyId) =>
        audit(
          u.id,
          companyId,
          old && d.password ? "Reset staff password" : "Saved staff account",
          id,
          {
            name: values.name,
            role: d.role,
            companyIds: d.companyIds,
            active: d.active,
          },
        ),
    ),
  );
  if (d.companyIds.length)
    await db.batch([
      write,
      remove,
      db.insert(memberships).values(
        [...new Set(d.companyIds)].map((companyId) => ({
          id: randomUUID(),
          userId: id,
          companyId,
        })),
      ),
      history,
    ]);
  else await db.batch([write, remove, history]);
  revalidatePath("/admin");
}
async function uploadImageImpl(u: StaffActor, form: FormData) {
  if (!canEdit(u.role, u.companyIds.length > 0))
    throw new ActionError("Editing permission required.");
  const f = form.get("file");
  if (!(f instanceof File) || f.size > maxImageBytes)
    throw new ActionError("Choose an image up to 3 MB.");
  const bytes = await optimizeImage(Buffer.from(await f.arrayBuffer()));
  const id = randomUUID();
  const db = database();
  await db.batch([
    db.insert(assets).values({
      id,
      mime: "image/webp",
      data: bytes.toString("base64"),
      uploadedBy: u.id,
    }),
    db.insert(activity).values(audit(u.id, null, "Uploaded image", id)),
  ]);
  return `/api/assets/${id}`;
}
export async function saveEntry(input: unknown) {
  return safeAction("Save update", (actor, identifyCompany) =>
    saveEntryImpl(actor, input, identifyCompany),
  );
}

export async function deleteEntry(id: string, updatedAt: string) {
  return safeAction("Delete update", (actor, identifyCompany) =>
    deleteEntryImpl(actor, { id, updatedAt }, identifyCompany),
  );
}

export async function saveCompany(input: unknown) {
  return safeAction("Save company", (actor, identifyCompany) =>
    saveCompanyImpl(actor, input, identifyCompany),
  );
}

export async function saveStaff(input: unknown) {
  return safeAction("Save staff", (actor) => saveStaffImpl(actor, input));
}

export async function uploadImage(form: FormData) {
  return safeAction("Upload image", (actor) => uploadImageImpl(actor, form));
}
