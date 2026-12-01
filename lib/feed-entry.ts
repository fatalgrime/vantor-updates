import type { Entry } from "./schema";
import { isVisible } from "./policy";

export type FeedEntry = Pick<
  Entry,
  | "id"
  | "slug"
  | "companyId"
  | "title"
  | "summary"
  | "body"
  | "category"
  | "version"
  | "featured"
  | "pinned"
  | "publishedAt"
>;

/** Send only public fields needed for cards and their local keyword filter. */
export function feedEntry(entry: FeedEntry): FeedEntry {
  const {
    id,
    slug,
    companyId,
    title,
    summary,
    body,
    category,
    version,
    featured,
    pinned,
    publishedAt,
  } = entry;
  return {
    id,
    slug,
    companyId,
    title,
    summary,
    body,
    category,
    version,
    featured,
    pinned,
    publishedAt,
  };
}

type StoredPublicEntry = Omit<FeedEntry, "publishedAt"> & {
  publishedAt: string | null;
  updatedAt: string;
  status: string;
};

/** Next's persistent cache serializes dates. Restore them before visibility checks. */
export function restorePublicEntries(
  entries: StoredPublicEntry[],
  now = new Date(),
) {
  return entries
    .map((entry) => ({
      ...entry,
      publishedAt: entry.publishedAt ? new Date(entry.publishedAt) : null,
      updatedAt: new Date(entry.updatedAt),
    }))
    .filter((entry) => isVisible(entry.status, entry.publishedAt, now));
}
