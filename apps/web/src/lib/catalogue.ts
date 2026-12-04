/** Public catalogue helpers — API first, verified seed fallback. Never includes prices. */
import "server-only";
import type { CategorySummary, ProductCard, ProductDetail } from "@ijp/shared";
import type { PriceDisplayMode, ProductKind } from "@ijp/shared";
import seed from "@/data/catalogue-seed.json";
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

function toCard(p: SeedProduct): ProductCard {
  return {
    id: p.sku,
    slug: p.slug,
    name: p.name,
    category: p.category,
    kind: p.kind as ProductKind,
    shortDescription: p.shortDescription,
    imageUrl: null,
    priceDisplayMode: p.priceDisplayMode as PriceDisplayMode,
    registerable: p.registerable,
    trialEligible: p.trialEligible,
  };
}

function toDetail(p: SeedProduct): ProductDetail {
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
    gallery: [],
    stockStatus: null,
    leadTime: null,
    shareUrl: `${SITE_URL}/products/${p.slug}`,
  };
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
  if (live) return { source: "api", products: live };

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
  if (live) return { source: "api", product: live };
  const seed = visibleSeed.find((p) => p.slug === slug);
  if (!seed) return null;
  return { source: "seed", product: toDetail(seed) };
}

export function listPublicDocuments() {
  return seedDocuments
    .filter((d) => d.audience === "public" || d.accessRule === "Public")
    .map((d) => ({
      code: d.code,
      title: d.title,
      section: d.section,
      audience: d.audience,
      accessRule: d.accessRule,
      sizeMb: d.sizeMb,
    }));
}

export function listBrochureTitles() {
  return seedDocuments
    .filter((d) => d.section.toLowerCase().includes("brochure"))
    .slice(0, 24)
    .map((d) => ({ code: d.code, title: d.title, section: d.section, accessRule: d.accessRule }));
}

export const SERVICE_SEED = visibleSeed.filter((p) => p.kind === "service" || p.category === "Services").map(toDetail);

export const FEATURED_SLUGS = [
  "anser-sph-smart-printhead-package",
  "anser-x1",
  "anser-a1-2-inch-case-coder",
  "ijp-mti-bt-600-carton-taper-and-anser-coding-package",
];
