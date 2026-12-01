import "server-only";
import { and, arrayContains, eq, isNull, or, sql } from "drizzle-orm";
import { database } from "./db";
import { assets, companies, entries } from "./schema";
import { canEdit, isVisible } from "./policy";
import { markdownImageIds } from "./markdown-assets";

type AssetActor = { id: string; role: string; companyIds: string[] };

export async function assetAccess(id: string) {
  const db = database();
  const path = `/api/assets/${id}`;
  const [asset] = await db
    .select({ uploadedBy: assets.uploadedBy })
    .from(assets)
    .where(eq(assets.id, id));
  if (!asset) return null;
  const logo = await db
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.logo, path))
    .limit(1);
  // Company logos are public. Avoid searching update bodies for every logo request.
  if (logo.length)
    return {
      public: true,
      companyLogo: true,
      uploadedBy: asset.uploadedBy,
      companyIds: new Set<string>(),
    };
  const matches = await db
    .select({
      companyId: entries.companyId,
      status: entries.status,
      publishedAt: entries.publishedAt,
      legacyBody: sql<
        string | null
      >`case when ${entries.imageIds} is null then ${entries.body} end`,
    })
    .from(entries)
    .where(
      or(
        arrayContains(entries.imageIds, [id]),
        // Existing entries retain their URLs and are checked with the same Markdown parser.
        and(isNull(entries.imageIds), sql`${entries.body} like ${`%${id}%`}`),
      ),
    );
  const references = matches.filter(
    (entry) =>
      entry.legacyBody === null ||
      markdownImageIds(entry.legacyBody).includes(id),
  );
  return {
    companyLogo: false,
    public: references.some(({ status, publishedAt }) =>
      isVisible(status, publishedAt),
    ),
    uploadedBy: asset.uploadedBy,
    companyIds: new Set(references.map((entry) => entry.companyId)),
  };
}

export function canReadAsset(
  access: NonNullable<Awaited<ReturnType<typeof assetAccess>>>,
  actor: AssetActor | null,
) {
  if (access.public) return true;
  if (!actor) return false;
  return canEdit(
    actor.role,
    access.uploadedBy === actor.id ||
      actor.companyIds.some((id) => access.companyIds.has(id)),
  );
}
