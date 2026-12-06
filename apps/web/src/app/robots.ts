import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** Preview/staging must not be indexed as the official site. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== "production") {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/account", "/agent/portal", "/embed", "/join", "/q", "/s", "/r"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
