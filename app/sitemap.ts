import type { MetadataRoute } from "next";
import { sitemapData } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (
    process.env.NEXTAUTH_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  const data = await sitemapData();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/companies`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/sitemap`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    ...data.companies.map((c) => ({
      url: `${base}/companies/${c.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...data.entries.map((e) => ({
      url: `${base}/updates/${e.slug}`,
      lastModified: e.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
