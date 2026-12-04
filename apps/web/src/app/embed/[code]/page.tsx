/** Agent showcase (v3 decision 55). Embedded on an agent's website in an iframe. No prices. Enquiries go to the agent as leads. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BRAND } from "@ijp/shared";
import { publicGet } from "@/lib/server";
import { EnquiryForm } from "./EnquiryForm";

type Props = { params: Promise<{ code: string }> };
type Showcase = { agent: string; products: { slug: string; name: string; category: string; shortDescription: string; imageUrl: string | null; warrantyText: string | null }[] };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const s = await publicGet<Showcase>(`/v1/embed/${encodeURIComponent(code)}`, 600);
  return {
    title: s ? `ANSER products · ${s.agent}` : "ANSER coding and marking",
    description: s
      ? `ANSER coding and marking through ${s.agent}. Enquire for a quote — prices are never shown in this embed.`
      : "ANSER coding and marking. Enquire for a quote — prices are never shown in this embed.",
    robots: { index: false, follow: false },
  };
}

export default async function Embed({ params }: Props) {
  const { code } = await params;
  const s = await publicGet<Showcase>(`/v1/embed/${encodeURIComponent(code)}`, 600);
  if (!s) notFound();
  const cats = [...new Set(s.products.map((p) => p.category))];
  return (
    <div style={{ padding: 16, background: "#fff" }}>
      <div className="row between" style={{ marginBottom: 14 }}>
        <div>
          <div style={{ fontWeight: 800, letterSpacing: "0.04em" }}>INKJET<span style={{ color: "var(--green)" }}>PRINT</span> <span className="muted small">· supplied through {s.agent}</span></div>
          <div className="small muted">ANSER coding and marking, and IJP-MTI packaging machines. Australian support from Sydney.</div>
        </div>
        <a className="btn primary sm" href="#enquire">Enquire</a>
      </div>
      {cats.map((c) => (
        <section key={c} style={{ marginBottom: 22 }}>
          <h2 style={{ fontSize: 17, margin: "0 0 10px" }}>{c}</h2>
          <div className="features">
            {s.products.filter((p) => p.category === c).map((p) => (
              <div className="feature" key={p.slug}>
                {p.imageUrl && <img src={p.imageUrl} alt={p.name} style={{ aspectRatio: "4/3", objectFit: "contain", width: "100%", background: "var(--soft)", borderRadius: 8, marginBottom: 8 }} loading="lazy" />}
                <h3>{p.name}</h3>
                <p>{p.shortDescription}</p>
                {p.warrantyText && <p className="small" style={{ marginTop: 6 }}>{p.warrantyText}</p>}
                <a className="btn sm" style={{ marginTop: 10 }} href={`#enquire`} data-product={p.name}>Ask about this</a>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section id="enquire" className="card" style={{ maxWidth: 640 }}>
        <h2>Send an enquiry</h2>
        <p className="small muted">Prices depend on your setup — we'll come back with a quote. {BRAND.legalName} handles your details under its privacy policy and shares them with {s.agent}.</p>
        <EnquiryForm code={code} products={s.products.map((p) => p.name)} />
      </section>
    </div>
  );
}
