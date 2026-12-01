import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/login", "/settings"],
    },
    sitemap: process.env.NEXTAUTH_URL
      ? `${process.env.NEXTAUTH_URL.replace(/\/+$/, "")}/sitemap.xml`
      : undefined,
  };
}
