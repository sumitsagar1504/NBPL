import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const root = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/auth", "/api"],
    },
    sitemap: new URL("/sitemap.xml", root).href,
  };
}
