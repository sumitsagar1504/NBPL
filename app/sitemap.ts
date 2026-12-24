import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const root = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return [
    "",
    "standings",
    "teams",
    "fixtures",
    "results",
    "live",
    "knockouts",
    "statistics",
    "rules",
  ].map((path) => ({ url: new URL("/" + path, root).href }));
}
