import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

// / is the only indexable page. Everything else (/confirmed, /thank-you, /bio,
// /webinar, the legal pages) carries a noindex robots meta tag.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${siteUrl().replace(/\/$/, "")}/`, changeFrequency: "weekly", priority: 1 }];
}
