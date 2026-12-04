/** Public catalogue helpers — API first, verified seed fallback. Never includes prices. */
import "server-only";
import type { CategorySummary, ProductCard, ProductDetail } from "@ijp/shared";
import type { PriceDisplayMode, ProductKind } from "@ijp/shared";
import seed from "@/data/catalogue-seed.json";
import imageMap from "@/data/product-image-map.json";
import { publicGet } from "./server";
import { SITE_URL } from "./site-url";

type SeedProduct = {
  sku: string;
  slug: string;
  category: string;
  kind: string;
  name: string;
  shortDescription: string;
  keySpecs: string;
  compatibleWith: string;
  priceDisplayMode: string;
  registerable: boolean;
  trialEligible: boolean;
  warrantyText: string | null;
  sortOrder: number;
};

type SeedDoc = {
  code: string;
  title: string;
  section: string;
  audience: string;
  accessRule: string;
  sizeMb: number | null;
};

const seedCategories = seed.categories as { slug: string; name: string; sortOrder: number }[];
const visibleSeed = seed.products as SeedProduct[];
const seedDocuments = seed.documents as SeedDoc[];

const localImageBySlug = new Map(
  (imageMap.matched as { slug: string; publicPath: string }[]).map((m) => [m.slug, m.publicPath]),
);

function resolveImageUrl(slug: string, apiUrl?: string | null): string | null {
  if (apiUrl) return apiUrl;
  return localImageBySlug.get(slug) ?? null;
}

function toCard(p: SeedProduct): ProductCard {
  return {
    id: p.sku,
    slug: p.slug,
    name: p.name,
    category: p.category,
    kind: p.kind as ProductKind,
    shortDescription: p.shortDescription,
    imageUrl: resolveImageUrl(p.slug),
    priceDisplayMode: p.priceDisplayMode as PriceDisplayMode,
    registerable: p.registerable,
    trialEligible: p.trialEligible,
  };
}

function toDetail(p: SeedProduct): ProductDetail {
  const imageUrl = resolveImageUrl(p.slug);
  return {
    ...toCard(p),
    keySpecs: p.keySpecs.split("·").map((s) => s.trim()).filter(Boolean),
    compatibleWith: p.compatibleWith
      ? p.compatibleWith.split(";").map((s) => s.trim()).filter(Boolean)
      : [],
    warrantyText: p.warrantyText,
    dangerousGoods: false,
    brochure: null,
    videos: [],
    gallery: imageUrl ? [imageUrl] : [],
    stockStatus: null,
    leadTime: null,
    shareUrl: `${SITE_URL}/products/${p.slug}`,
  };
}

/** Enrich live API cards with verified local preview images when the API has none. */
function withLocalImages<T extends { slug: string; imageUrl?: string | null }>(items: T[]): T[] {
  return items.map((item) => ({
    ...item,
    imageUrl: resolveImageUrl(item.slug, item.imageUrl),
  }));
}

export type CatalogueSource = "api" | "seed";

export async function listCategories(): Promise<{ source: CatalogueSource; categories: CategorySummary[] }> {
  const live = await publicGet<CategorySummary[]>("/v1/catalogue/categories");
  if (live) return { source: "api", categories: live };

  const categories: CategorySummary[] = seedCategories.map((c) => ({
    id: c.slug,
    slug: c.slug,
    name: c.name,
    bannerUrl: null,
    productCount: visibleSeed.filter((p) => p.category === c.name).length,
  }));
  return { source: "seed", categories };
}

export async function listProducts(opts?: {
  q?: string;
  category?: string;
  kind?: string;
}): Promise<{ source: CatalogueSource; products: ProductCard[] }> {
  const params = new URLSearchParams();
  if (opts?.q) params.set("q", opts.q);
  if (opts?.category) params.set("category", opts.category);
  if (opts?.kind) params.set("kind", opts.kind);
  const qs = params.toString();
  const live = await publicGet<ProductCard[]>(`/v1/catalogue/products${qs ? `?${qs}` : ""}`);
  if (live) return { source: "api", products: withLocalImages(live) };

  let products = visibleSeed.map(toCard);
  if (opts?.category) {
    const cat = seedCategories.find((c) => c.slug === opts.category || c.name === opts.category);
    const name = cat?.name ?? opts.category;
    products = products.filter((p) => p.category === name);
  }
  if (opts?.kind) products = products.filter((p) => p.kind === opts.kind);
  if (opts?.q) {
    const q = opts.q.toLowerCase();
    products = products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.shortDescription.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
    );
  }
  return { source: "seed", products };
}

export async function getProduct(slug: string): Promise<{ source: CatalogueSource; product: ProductDetail } | null> {
  const live = await publicGet<ProductDetail>(`/v1/catalogue/products/${encodeURIComponent(slug)}`);
  if (live) {
    return {
      source: "api",
      product: {
        ...live,
        imageUrl: resolveImageUrl(live.slug, live.imageUrl),
        gallery:
          live.gallery?.length
            ? live.gallery
            : resolveImageUrl(live.slug)
              ? [resolveImageUrl(live.slug)!]
              : [],
      },
    };
  }
  const seedHit = visibleSeed.find((p) => p.slug === slug);
  if (!seedHit) return null;
  return { source: "seed", product: toDetail(seedHit) };
}

const PRIVATE_DOC_MARKERS = [
  "distributor",
  "agent onboarding",
  "unbranded",
  "confidential",
  "sales manual",
  "warranty and rma",
  "never show",
  "sales and marketing",
  "change log",
];

function isPublicSafeDoc(d: SeedDoc): boolean {
  const hay = `${d.section} ${d.title} ${d.audience} ${d.accessRule}`.toLowerCase();
  if (PRIVATE_DOC_MARKERS.some((m) => hay.includes(m))) return false;
  // Placeholder / not-yet-supplied files must never appear as downloadable catalogue entries.
  if (hay.includes("none on file") || hay.includes("not for upload") || hay.includes("robin to request")) return false;
  return d.audience === "public" || d.accessRule === "Public" || d.accessRule.toLowerCase().includes("public");
}

export function listPublicDocuments() {
  return seedDocuments.filter(isPublicSafeDoc).map((d) => ({
    code: d.code,
    title: d.title,
    section: d.section,
    audience: d.audience,
    accessRule: d.accessRule,
    sizeMb: d.sizeMb,
  }));
}

export type DownloadBucket =
  | "brochures"
  | "manuals"
  | "technical"
  | "firmware"
  | "software"
  | "guides"
  | "other";

function bucketForSection(section: string): DownloadBucket {
  const s = section.toLowerCase();
  if (s.includes("brochure")) return "brochures";
  if (s.includes("manual") || s.includes("installation")) return "manuals";
  if (s.includes("firmware")) return "firmware";
  if (s.includes("software") || s.includes("nexlink") || s.includes("xonnect")) return "software";
  if (s.includes("troubleshoot") || s.includes("care") || s.includes("guide") || s.includes("catalogue")) return "guides";
  if (s.includes("integration") || s.includes("protocol") || s.includes("safety") || s.includes("sds")) return "technical";
  return "other";
}

/** Titles only — never invent download URLs. File bytes stay behind signed-in storage. */
export function listDownloadCatalogue() {
  const buckets: Record<DownloadBucket, { code: string; title: string; section: string; accessRule: string }[]> = {
    brochures: [],
    manuals: [],
    technical: [],
    firmware: [],
    software: [],
    guides: [],
    other: [],
  };
  for (const d of seedDocuments) {
    if (!isPublicSafeDoc(d) && !d.section.toLowerCase().includes("brochure") && !d.section.toLowerCase().includes("manual") && !d.section.toLowerCase().includes("firmware") && !d.section.toLowerCase().includes("software") && !d.section.toLowerCase().includes("care") && !d.section.toLowerCase().includes("catalogue") && !d.section.toLowerCase().includes("troubleshoot") && !d.section.toLowerCase().includes("integration") && !d.section.toLowerCase().includes("safety")) {
      continue;
    }
    // Still exclude explicitly private packs even if section matches a public-looking label.
    const hay = `${d.section} ${d.title}`.toLowerCase();
    if (PRIVATE_DOC_MARKERS.some((m) => hay.includes(m))) continue;
    if (hay.includes("none on file") || hay.includes("not for upload") || hay.includes("robin to request")) continue;
    const bucket = bucketForSection(d.section);
    buckets[bucket].push({
      code: d.code,
      title: d.title,
      section: d.section,
      accessRule: d.accessRule,
    });
  }
  return buckets;
}

export function listBrochureTitles() {
  return listDownloadCatalogue().brochures.slice(0, 24);
}

export const SERVICE_SEED = visibleSeed.filter((p) => p.kind === "service" || p.category === "Services").map(toDetail);

export const FEATURED_SLUGS = [
  "anser-sph-smart-printhead-package",
  "anser-x1",
  "anser-a1-2-inch-case-coder",
  "ijp-mti-bt-600-carton-taper-and-anser-coding-package",
];
