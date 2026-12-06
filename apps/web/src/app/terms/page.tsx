import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTACT } from "@ijp/shared";
import { Page, PageHero } from "@/components/site";

export const metadata: Metadata = {
  title: "Terms",
  description: `Interim summary of how the ${BRAND.name} website and app are used — pending legal review.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Legal"
        title="Terms of use"
        lead="A short summary of how the INKJETPRINT website and app work."
      />
      <section className="section">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <div className="note" style={{ marginBottom: 24 }}>
            <b>Interim summary.</b> This page is a short summary only. It is pending review by our lawyer and will be replaced by full terms.
            It does not set out warranties, service levels or other detailed commercial terms.
          </div>

          <h2>Who we are</h2>
          <p>
            This website and the INKJETPRINT app are operated by {BRAND.legalName} (ABN {BRAND.abn}), {BRAND.address}.
          </p>

          <h2 style={{ marginTop: 36 }}>Using the website and app</h2>
          <p>
            The public pages describe our products and services for information. Use the website and app for lawful business purposes,
            keep your sign-in details private, and give us accurate information.
          </p>

          <h2 style={{ marginTop: 36 }}>Accounts and approval</h2>
          <p>
            Anyone can create a sign-in and verify their email. Business accounts are subject to approval by {BRAND.name}.
            Quotes, ordering and prices are available only after your business has been approved. We may decline or suspend an account.
          </p>

          <h2 style={{ marginTop: 36 }}>Prices and quotes</h2>
          <ul style={{ paddingLeft: 20, display: "grid", gap: 6 }}>
            <li>Public pages never show prices.</li>
            <li>Prices are shown only to signed-in users of approved accounts, and only to roles that are allowed to see them.</li>
            <li>Quotes are issued through Xero. A quote is the document that applies to a purchase, not a price you may have seen elsewhere.</li>
          </ul>

          <h2 style={{ marginTop: 36 }}>Warranty and support</h2>
          <p>
            Product warranty and replacement terms are those that {BRAND.name} supplies with your quote or order. For help, call{" "}
            <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>.
          </p>

          <h2 style={{ marginTop: 36 }}>Questions</h2>
          <p>
            Email <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a> or phone{" "}
            <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>.
            See also our <Link href="/privacy">privacy summary</Link>.
          </p>

          <div className="row" style={{ marginTop: 24 }}>
            <Link className="btn" href="/privacy">Privacy</Link>
            <Link className="btn primary" href="/contact">Contact us</Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
