import type { MetadataRoute } from "next";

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
      disallow: ["/admin", "/account", "/embed", "/join", "/q", "/s", "/r"],
    },
  };
}
