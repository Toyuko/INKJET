/** Public product page (share links). No prices, ever — "Sign in for your price". */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { ProductDetail } from "@ijp/shared";
import { WORDING } from "@ijp/shared";
import { Page, StoreButtons } from "@/components/site";
import { publicGet } from "@/lib/server";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await publicGet<ProductDetail>(`/v1/catalogue/products/${encodeURIComponent((await params).slug)}`);
  return p ? { title: p.name, description: p.shortDescription, openGraph: { title: p.name, description: p.shortDescription, images: p.imageUrl ? [p.imageUrl] : [] } } : { title: "Product" };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await publicGet<ProductDetail>(`/v1/catalogue/products/${encodeURIComponent(slug)}`);
  if (!p) notFound();
  return (
    <Page>
      <div className="wrap section">
        <div className="product">
          <div>{p.imageUrl ? <img src={p.imageUrl} alt={p.name} /> : <div className="card muted">No photo yet</div>}</div>
          <div>
            <span className="pill">{p.category}</span>
            <h1 style={{ margin: "8px 0" }}>{p.name}</h1>
            <p>{p.shortDescription}</p>
            {p.keySpecs.length > 0 && (
              <ul>
                {p.keySpecs.map((s) => <li key={s}>{s}</li>)}
              </ul>
            )}
            {p.compatibleWith.length > 0 && <p className="small muted">Works with: {p.compatibleWith.join(", ")}</p>}
            {p.kind === "consumable" ? <p className="small muted">{WORDING.cartridgeWarranty}</p> : p.warrantyText && <p className="small muted">{p.warrantyText}</p>}
            <div className="note" style={{ margin: "18px 0" }}>
              <b>Sign in for your price.</b> Prices depend on your account, so they're only shown in the app and on your quote.
            </div>
            <div className="row">
              <Link className="btn primary" href={`/sign-in?next=/account`}>Sign in</Link>
              <a className="btn" href={`inkjetprint://product/${p.slug}`}>Open in the app</a>
            </div>
            <div style={{ marginTop: 22 }}>
              <StoreButtons desktop={false} />
            </div>
          </div>
        </div>
        {p.videos.filter((v) => v.youtubeId).length > 0 && (
          <div style={{ marginTop: 40 }}>
            <h2>Videos</h2>
            <div className="grid2">
              {p.videos.filter((v) => v.youtubeId).map((v) => (
                <iframe key={v.id} title={v.title} src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`} style={{ width: "100%", aspectRatio: "16/9", border: 0, borderRadius: 10 }} allowFullScreen />
              ))}
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
