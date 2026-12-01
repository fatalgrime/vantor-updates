import "server-only";
import { and, lte, inArray, desc } from "drizzle-orm";
import { cache } from "react";
import { database } from "./db";
import { companies, entries } from "./schema";
import { sampleCompanies, sampleEntries } from "./sample";
import { feedEntry, restorePublicEntries } from "./feed-entry";
import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { publicContentTag } from "./cache-tags";
import { isVisible } from "./policy";
import { connection } from "next/server";

const feedFields = {
  id: entries.id,
  slug: entries.slug,
  companyId: entries.companyId,
  title: entries.title,
  summary: entries.summary,
  body: entries.body,
  category: entries.category,
  version: entries.version,
  featured: entries.featured,
  pinned: entries.pinned,
  publishedAt: entries.publishedAt,
};

// Cache publication candidates, then check their timestamps on every request.
// A scheduled release becomes visible on time even while this snapshot is cached.
const cachedPublicSnapshot = unstable_cache(
  async () => {
    const db = database();
    const [cs, es] = await Promise.all([
      db.select().from(companies),
      db
        .select({
          ...feedFields,
          status: entries.status,
          updatedAt: entries.updatedAt,
        })
        .from(entries)
        .where(inArray(entries.status, ["published", "scheduled"]))
        .orderBy(desc(entries.publishedAt), desc(entries.id)),
    ]);
    return {
      companies: cs,
      entries: es.map((entry) => ({
        ...entry,
        publishedAt: entry.publishedAt?.toISOString() ?? null,
        updatedAt: entry.updatedAt.toISOString(),
      })),
    };
  },
  [
    "public-snapshot-v1",
    createHash("sha256")
      .update(process.env.DATABASE_URL ?? "sample")
      .digest("hex")
      .slice(0, 16),
  ],
  {
    tags: [publicContentTag],
    revalidate: 60,
  },
);

const publicSnapshot = cache(async () => {
  await connection();
  const now = new Date();
  if (!process.env.DATABASE_URL)
    return {
      companies: sampleCompanies,
      entries: sampleEntries.filter((entry) =>
        isVisible(entry.status, entry.publishedAt, now),
      ),
    };
  const snapshot = await cachedPublicSnapshot();
  return {
    companies: snapshot.companies,
    entries: restorePublicEntries(snapshot.entries, now),
  };
});

export function publishedEntryCondition(now = new Date()) {
  return and(
    inArray(entries.status, ["published", "scheduled"]),
    lte(entries.publishedAt, now),
  );
}
export async function publicData() {
  const data = await publicSnapshot();
  return {
    companies: data.companies,
    entries: data.entries.map(feedEntry),
    demo: !process.env.DATABASE_URL,
  };
}

export async function companyDirectoryData() {
  const data = await publicSnapshot();
  return {
    companies: data.companies,
    entries: data.entries.map(({ companyId, slug, title, publishedAt }) => ({
      companyId,
      slug,
      title,
      publishedAt,
    })),
  };
}

export const findPublicCompany = cache(async (slug: string) => {
  return (await publicSnapshot()).companies.find(
    (company) => company.slug === slug,
  );
});

export async function companyChangelog(companyId: string) {
  return {
    entries: (await publicSnapshot()).entries
      .filter((entry) => entry.companyId === companyId)
      .map(feedEntry),
    demo: !process.env.DATABASE_URL,
  };
}

export async function sitemapData() {
  if (!process.env.DATABASE_URL)
    return {
      companies: sampleCompanies.map(({ slug }) => ({ slug })),
      entries: sampleEntries.map(({ slug, updatedAt }) => ({
        slug,
        updatedAt,
      })),
    };
  const db = database();
  const [cs, es] = await Promise.all([
    db.select({ slug: companies.slug }).from(companies),
    db
      .select({ slug: entries.slug, updatedAt: entries.updatedAt })
      .from(entries)
      .where(publishedEntryCondition()),
  ]);
  return { companies: cs, entries: es };
}

export const findPublicUpdate = cache(async (slug: string) => {
  const data = await publicSnapshot();
  const entry = data.entries.find((update) => update.slug === slug);
  const company = data.companies.find(
    (company) => company.id === entry?.companyId,
  );
  return entry && company ? { entry, company } : undefined;
});

export async function relatedPublicUpdates(
  companyId: string,
  excludeId: string,
) {
  return (await publicSnapshot()).entries
    .filter((entry) => entry.companyId === companyId && entry.id !== excludeId)
    .sort(
      (a, b) =>
        (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0) ||
        a.slug.localeCompare(b.slug),
    )
    .slice(0, 3)
    .map(feedEntry);
}
