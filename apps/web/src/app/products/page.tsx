import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHero } from "@/components/site";
import { ProductCard, CatalogueNotice } from "@/components/ProductCard";
import { listCategories, listProducts } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Products",
  description: "ANSER coders, ink and cartridges, spare parts, accessories, end-of-line equipment and services from INKJETPRINT. Sign in for your account price.",
  alternates: { canonical: "/products" },
  openGraph: {
    title: "Product catalogue · INKJETPRINT",
    description: "Browse ANSER printers, ink, IJP-MTI end-of-line equipment and services. Prices require sign-in.",
    images: [{ url: "/catalogue/brand/hero-banner.png" }],
  },
};

type Props = { searchParams: Promise<{ q?: string; category?: string; kind?: string }> };

export default async function ProductsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const [{ source, categories }, { products }] = await Promise.all([
    listCategories(),
    listProducts({ q: sp.q, category: sp.category, kind: sp.kind }),
  ]);

  return (
    <Page>
      <PageHero
        eyebrow="Catalogue"
        title="Products"
        lead="Browse the verified INKJETPRINT catalogue. Public pages never show prices — sign in for your account price or enquire for a quote."
        actions={
          <>
            <Link className="btn primary" href="/contact">Enquire / quote</Link>
            <Link className="btn" href="/sign-in">Sign in for your price</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <CatalogueNotice source={source} />
          <form className="search-bar" action="/products" method="get">
            {sp.category ? <input type="hidden" name="category" value={sp.category} /> : null}
            {sp.kind ? <input type="hidden" name="kind" value={sp.kind} /> : null}
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Search products" aria-label="Search products" />
            <button className="btn primary" type="submit">Search</button>
            {(sp.q || sp.category || sp.kind) && <Link className="btn" href="/products">Clear</Link>}
          </form>

          <div className="filters" aria-label="Categories">
            <Link className={`btn sm ${!sp.category ? "on" : ""}`} href="/products">All</Link>
            {categories.filter((c) => c.productCount > 0).map((c) => (
              <Link
                key={c.slug}
                className={`btn sm ${sp.category === c.slug ? "on" : ""}`}
                href={`/products?category=${encodeURIComponent(c.slug)}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
              >
                {c.name}
              </Link>
            ))}
          </div>

          <p className="small muted">{products.length} product{products.length === 1 ? "" : "s"}</p>
          {products.length === 0 ? (
            <div className="card">
              <h2>No products match</h2>
              <p>Try another search or category, or <Link href="/contact">contact us</Link> for a recommendation.</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
