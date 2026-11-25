import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

// The noindex pages are NOT disallowed here on purpose: a crawler has to be
// able to fetch a page to see its noindex tag. Only the API is closed.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: `${siteUrl().replace(/\/$/, "")}/sitemap.xml`,
  };
}
