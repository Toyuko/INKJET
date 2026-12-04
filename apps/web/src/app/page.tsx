import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT, WORDING } from "@ijp/shared";
import { Page, StoreButtons, CtaBand } from "@/components/site";
import { ProductCard, CatalogueNotice } from "@/components/ProductCard";
import { MailingListForm } from "@/components/MailingListForm";
import { FEATURED_SLUGS, getProduct, listCategories } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: { absolute: "INKJETPRINT — More Than Ink." },
  description:
    "Industrial coding and marking for Australian manufacturers. ANSER printers, ink, end-of-line equipment, support and the INKJETPRINT app. Sign in for your account price.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "INKJETPRINT — More Than Ink.",
    description:
      "Industrial coding and marking for Australian manufacturers. ANSER printers, ink, end-of-line equipment and support.",
    images: [{ url: "/catalogue/brand/hero-banner.png", width: 1200, height: 628, alt: "INKJETPRINT complete system" }],
  },
};

const WHY = [
  { t: "Account pricing", d: "Public pages never show prices. Sign in to see your business price and request a Xero quote you can accept in the app." },
  { t: "ANSER specialists", d: "SPH, X1, A1 and U2 printers supplied and supported by INKJETPRINT Pty Ltd from Lane Cove West, NSW." },
  { t: WORDING.printerWarranty.split("(")[0]!.trim(), d: WORDING.printerWarrantyExtension },
  { t: "App + Printer Console", d: "Register printers, check status, raise tickets and manage team requests on iPhone, Android, Windows and Mac." },
];

const INDUSTRIES = [
  {
    t: "Food and beverage",
    d: "Date codes, batch marks and cartons on production and packing lines.",
    img: "/catalogue/brand/hero-coding.jpg",
  },
  {
    t: "Packaging and fulfilment",
    d: "Case coding, labelling and end-of-line carton systems.",
    img: "/catalogue/brand/hero-eol.jpg",
  },
  {
    t: "Industrial manufacturing",
    d: "Parts marking, drums, pallets and bulk packaging.",
    img: "/catalogue/brand/hero-machines.jpg",
  },
  {
    t: "Contract packing",
    d: "Flexible coding setups that move with your SKUs and shifts.",
    img: "/catalogue/brand/hero-home.jpg",
  },
];

export default async function Home() {
  const { source, categories } = await listCategories();
  const featured = (
    await Promise.all(FEATURED_SLUGS.map(async (slug) => (await getProduct(slug))?.product ?? null))
  ).filter(Boolean);

  return (
    <Page>
      <section className="hero hero-visual">
        <div className="hero-media" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/catalogue/brand/hero-home.jpg" alt="" />
        </div>
        <div className="wrap hero-copy">
          <p className="eyebrow">Australian coding and marking</p>
          <h1>
            Industrial printing solutions, <em>built around your line.</em>
          </h1>
          <p>
            ANSER printers, ink and cartridges, end-of-line equipment and support — with an app that keeps your fleet, quotes and tickets in one place.
          </p>
          <div className="row">
            <Link className="btn primary" href="/products">Browse products</Link>
            <Link className="btn ghost" href="/contact">Request a quote</Link>
            <Link className="btn ghost" href="/sign-in">Sign in</Link>
          </div>
          <div style={{ marginTop: 22 }}>
            <StoreButtons />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Featured products</h2>
          <p className="lead">Verified catalogue items from the INKJETPRINT range. Sign in for your account price — public pages never show prices.</p>
          <CatalogueNotice source={source} />
          <div className="product-grid">
            {featured.map((p) => (p ? <ProductCard key={p.slug} product={p} /> : null))}
          </div>
          <div className="row" style={{ marginTop: 22 }}>
            <Link className="btn primary" href="/products">View full catalogue</Link>
            <Link className="btn" href="/contact">Product enquiry</Link>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="wrap">
          <h2>Product categories</h2>
          <p className="lead">Explore the ranges we supply and support.</p>
          <div className="category-grid">
            {categories.filter((c) => c.productCount > 0).map((c) => (
              <Link key={c.slug} href={`/products?category=${encodeURIComponent(c.slug)}`} className="category-card">
                <h3>{c.name}</h3>
                <p>{c.productCount} products</p>
                <span>Browse →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Applications and industries</h2>
          <p className="lead">Coding and marking for manufacturers who need reliable marks on the line.</p>
          <div className="industry-grid">
            {INDUSTRIES.map((i) => (
              <div className="industry industry-photo" key={i.t}>
                <div className="industry-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.img} alt="" loading="lazy" />
                </div>
                <div className="industry-body">
                  <h3>{i.t}</h3>
                  <p>{i.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="wrap">
          <h2>Why choose INKJETPRINT</h2>
          <p className="lead">Practical support from a local team — not a brochure of invented claims.</p>
          <div className="features">
            {WHY.map((f) => (
              <div className="feature" key={f.t}>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap row between" style={{ alignItems: "flex-start", gap: 28 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <h2>Customer support</h2>
            <p className="lead">Line stopped? Call {CONTACT.supportPhone}. For tickets with photos and printer status, use the app or your signed-in account.</p>
            <div className="row">
              <a className="btn primary" href={`tel:${CONTACT.supportPhoneIntl}`}>Call support</a>
              <Link className="btn" href="/support">Support options</Link>
              <Link className="btn" href="/account/support">Open a ticket</Link>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <h2>Get special offers by email</h2>
            <p className="lead">Double opt-in. Unsubscribe any time.</p>
            <MailingListForm />
          </div>
        </div>
      </section>

      <CtaBand
        title="Become an INKJETPRINT agent"
        lead="Refer manufacturers who need coding and marking. Referral link, lead protection and commission on paid printer and machine sales."
        primary={<Link className="btn primary" href="/agent">Learn about becoming an agent</Link>}
        secondary={<Link className="btn" href="/contact">Talk to us</Link>}
      />

      <section className="section alt">
        <div className="wrap row between">
          <div>
            <h2>Ready for a quote?</h2>
            <p className="lead" style={{ margin: 0 }}>Tell us about your product, substrate and line. We&apos;ll come back with the right coding setup.</p>
          </div>
          <div className="row">
            <Link className="btn primary" href="/contact">Contact / enquire</Link>
            <Link className="btn" href="/sign-in">Customer sign in</Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
