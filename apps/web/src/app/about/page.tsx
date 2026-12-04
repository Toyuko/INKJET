import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTACT, WORDING } from "@ijp/shared";
import { Page, PageHero } from "@/components/site";

export const metadata: Metadata = {
  title: "About",
  description: `About ${BRAND.legalName} — coding and marking for Australian manufacturers from ${BRAND.address}.`,
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <Page>
      <PageHero
        eyebrow="About"
        title={`${BRAND.name} — ${BRAND.tagline}`}
        lead="We supply and support ANSER coding printers, ink and related end-of-line equipment for Australian manufacturers."
      />
      <section className="section">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <h2>Who we are</h2>
          <p>
            {BRAND.legalName} (ABN {BRAND.abn}) operates from {BRAND.address}.
            We focus on practical coding and marking: printers, consumables, accessories, services and an app that helps customers register printers, request quotes and get support.
          </p>
          <p>
            Public website pages never show prices. Customers sign in to see their account price and work with Xero quotes through the INKJETPRINT platform.
          </p>

          <h2 style={{ marginTop: 36 }}>What we stand behind</h2>
          <div className="features" style={{ marginTop: 14 }}>
            <div className="feature">
              <h3>Printer warranty</h3>
              <p>{WORDING.printerWarranty}</p>
            </div>
            <div className="feature">
              <h3>Older printers</h3>
              <p>{WORDING.printerWarrantyExtension}</p>
            </div>
            <div className="feature">
              <h3>Cartridge care</h3>
              <p>{WORDING.cartridgeCare}</p>
            </div>
          </div>

          <h2 style={{ marginTop: 36 }}>Visit and contact</h2>
          <p>
            {BRAND.address}<br />
            Phone <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a><br />
            Sales <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a><br />
            Website <a href={BRAND.website}>{BRAND.website.replace(/^https?:\/\//, "")}</a>
          </p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn primary" href="/contact">Contact us</Link>
            <Link className="btn" href="/products">Browse products</Link>
            <Link className="btn" href="/agent">Become an agent</Link>
          </div>
          <p className="small muted" style={{ marginTop: 24 }}>
            This page uses only verified company details from the product brand record. Trading history, certifications and customer logos are omitted until they are confirmed for publication.
          </p>
        </div>
      </section>
    </Page>
  );
}
