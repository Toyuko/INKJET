import type { MetadataRoute } from "next";
import { listProducts } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site-url";

/** Public routes only (slugs, never amounts). Account, admin, embed and share links are excluded. */
const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/products", priority: 0.9, changeFrequency: "weekly" },
  { path: "/services", priority: 0.8, changeFrequency: "monthly" },
  { path: "/downloads", priority: 0.6, changeFrequency: "monthly" },
  { path: "/support", priority: 0.7, changeFrequency: "monthly" },
  { path: "/about", priority: 0.6, changeFrequency: "yearly" },
  { path: "/contact", priority: 0.7, changeFrequency: "yearly" },
  { path: "/agent", priority: 0.6, changeFrequency: "monthly" },
  { path: "/agent/apply", priority: 0.5, changeFrequency: "monthly" },
  { path: "/nexlink", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/sign-in", priority: 0.4, changeFrequency: "yearly" },
  { path: "/register", priority: 0.5, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path === "/" ? "" : r.path}`,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  try {
    const { products } = await listProducts();
    const slugs = [...new Set(products.map((p) => p.slug).filter(Boolean))];
    for (const slug of slugs) {
      entries.push({ url: `${SITE_URL}/products/${encodeURIComponent(slug)}`, changeFrequency: "monthly", priority: 0.6 });
    }
  } catch {
    // Catalogue unavailable at build/request time — static routes still ship.
  }

  return entries;
}
