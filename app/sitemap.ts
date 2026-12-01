import type { MetadataRoute } from "next";
import { sitemapData } from "@/lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  const data = await sitemapData();
  return [
    { url: base },
    { url: `${base}/companies` },
    { url: `${base}/terms` },
    { url: `${base}/privacy` },
    ...data.companies.map((c) => ({ url: `${base}/companies/${c.slug}` })),
    ...data.entries.map((e) => ({
      url: `${base}/updates/${e.slug}`,
      lastModified: e.updatedAt,
    })),
  ];
}
