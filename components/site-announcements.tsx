import { desc, isNotNull } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { createHash } from "node:crypto";
import { connection } from "next/server";
import { database } from "@/lib/db";
import { announcements } from "@/lib/schema";
import { AnnouncementBanners } from "./announcement-banners";
import { publicAnnouncementsTag } from "@/lib/cache-tags";

const cachedAnnouncements = unstable_cache(
  async () => {
    const items = await database()
      .select({
        id: announcements.id,
        title: announcements.title,
        message: announcements.message,
        dismissible: announcements.dismissible,
        publishedAt: announcements.publishedAt,
        dismissalRevision: announcements.dismissalRevision,
        type: announcements.type,
        linkUrl: announcements.linkUrl,
        linkLabel: announcements.linkLabel,
      })
      .from(announcements)
      .where(isNotNull(announcements.publishedAt))
      .orderBy(desc(announcements.publishedAt), desc(announcements.id));
    return items.map((item) => ({
      ...item,
      publishedAt: item.publishedAt?.toISOString() ?? null,
    }));
  },
  [
    "public-announcements-v1",
    createHash("sha256")
      .update(process.env.DATABASE_URL ?? "sample")
      .digest("hex")
      .slice(0, 16),
  ],
  { revalidate: 60, tags: [publicAnnouncementsTag] },
);

export async function SiteAnnouncements() {
  if (!process.env.DATABASE_URL) return null;
  await connection();
  const stored = await cachedAnnouncements().catch(() => {
    console.error("Could not load site announcements.");
    return [];
  });
  const now = Date.now();
  const items = stored
    .map((item) => ({
      ...item,
      publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
    }))
    .filter((item) => item.publishedAt && item.publishedAt.getTime() <= now);
  if (!items.length) return null;

  return <AnnouncementBanners items={items} />;
}
