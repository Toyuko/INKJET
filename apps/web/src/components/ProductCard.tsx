import Link from "next/link";
import type { ProductCard as ProductCardType } from "@ijp/shared";

export function ProductCard({ product }: { product: ProductCardType }) {
  return (
    <Link href={`/products/${product.slug}`} className="product-card">
      <div className="product-card-media">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrl} alt={product.name} loading="lazy" />
        ) : (
          <div className="product-card-placeholder" aria-hidden>
            {product.name.slice(0, 1)}
          </div>
        )}
      </div>
      <div className="product-card-body">
        <span className="pill">{product.category}</span>
        <h3>{product.name}</h3>
        <p>{product.shortDescription}</p>
        <span className="product-card-cta">View details →</span>
      </div>
    </Link>
  );
}

export function CatalogueNotice({ source }: { source: "api" | "seed" }) {
  if (source === "api") {
    return (
      <div className="note" style={{ marginBottom: 18 }}>
        Live catalogue from the API. Public pages never show prices — <Link href="/sign-in">sign in</Link> for your account price or <Link href="/contact">enquire</Link> for a quote.
      </div>
    );
  }
  return (
    <div className="note" style={{ marginBottom: 18 }}>
      Showing the verified product catalogue from seed data. Verified product photos are served from this site for preview; live stock status appears when the staging API is connected (<code>API_URL</code>).
      Public pages never show prices — <Link href="/sign-in">sign in</Link> for your account price or <Link href="/contact">enquire</Link> for a quote.
    </div>
  );
}
