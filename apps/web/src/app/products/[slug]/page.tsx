import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, WORDING } from "@ijp/shared";
import { Page } from "@/components/site";
import { CatalogueNotice } from "@/components/ProductCard";
import { RequestQuoteButton } from "@/components/RequestQuoteButton";
import { getProduct } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site-url";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const hit = await getProduct(slug);
  if (!hit) return { title: "Product", robots: { index: false } };
  const p = hit.product;
  const description = `${p.shortDescription} Sign in for your account price — prices are never shown on this public page.`;
  return {
    title: p.name,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: {
      title: `${p.name} · ${BRAND.name}`,
      description: p.shortDescription,
      images: p.imageUrl ? [{ url: p.imageUrl, alt: p.name }] : [],
      type: "website",
      url: `${SITE_URL}/products/${p.slug}`,
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const hit = await getProduct(slug);

  if (!hit) {
    return (
      <Page>
        <div className="wrap section">
          <h1>Product unavailable</h1>
          <p className="lead">We couldn&apos;t find this product in the verified catalogue.</p>
          <div className="row">
            <Link className="btn primary" href="/products">Back to products</Link>
            <Link className="btn" href="/contact">Contact us</Link>
          </div>
        </div>
      </Page>
    );
  }

  const { product: p, source } = hit;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.shortDescription,
    sku: p.id,
    category: p.category,
    image: p.imageUrl ? [p.imageUrl.startsWith("http") ? p.imageUrl : `${SITE_URL}${p.imageUrl}`] : undefined,
    brand: { "@type": "Brand", name: p.name.startsWith("ANSER") ? "ANSER" : BRAND.name },
    url: `${SITE_URL}/products/${p.slug}`,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/products/${p.slug}`,
      availability: "https://schema.org/InStock",
      priceCurrency: "AUD",
      // Price intentionally omitted — public catalogue never exposes RRP or account prices.
      description: "Sign in for your account price",
    },
  };

  return (
    <Page>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="wrap section">
        <p className="small muted" style={{ marginBottom: 12 }}>
          <Link href="/products">Products</Link>
          {" / "}
          <span>{p.category}</span>
          {" / "}
          {p.name}
        </p>
        <CatalogueNotice source={source} />
        <div className="product">
          <div>
            {p.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt={p.name} />
            ) : (
              <div className="card muted" style={{ aspectRatio: "1", display: "grid", placeItems: "center", fontSize: 48, fontWeight: 800 }}>
                {p.name.slice(0, 1)}
              </div>
            )}
          </div>
          <div>
            <span className="pill">{p.category}</span>
            <h1 style={{ margin: "8px 0" }}>{p.name}</h1>
            <p>{p.shortDescription}</p>
            {p.keySpecs.length > 0 && (
              <ul>
                {p.keySpecs.map((s) => <li key={s}>{s}</li>)}
              </ul>
            )}
            {p.compatibleWith.length > 0 && <p className="small muted">Works with: {p.compatibleWith.join("; ")}</p>}
            {p.kind === "consumable" ? (
              <p className="small muted">{WORDING.cartridgeWarranty}</p>
            ) : (
              p.warrantyText && <p className="small muted">{p.warrantyText}</p>
            )}
            <div className="note" style={{ margin: "18px 0" }}>
              <b>Sign in for your price.</b> Prices depend on your account, so they&apos;re only shown after authentication — never on public pages.
            </div>
            <div className="row">
              <Link className="btn primary" href={`/contact?product=${encodeURIComponent(p.name)}`}>Enquire about this product</Link>
              <RequestQuoteButton productId={p.id} priceDisplayMode={p.priceDisplayMode} live={source === "api"} />
              <Link className="btn" href="/products">All products</Link>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
