import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/athlete/", "/auth", "/dashboard", "/offline", "/workspace"] },
    sitemap: `${getSiteOrigin()}/sitemap.xml`,
  };
}
