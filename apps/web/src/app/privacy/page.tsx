import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTACT } from "@ijp/shared";
import { Page, PageHero } from "@/components/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: `How ${BRAND.legalName} handles information on this website and in the INKJETPRINT app — interim summary pending legal review.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Legal"
        title="Privacy"
        lead="A plain-language summary of how we handle information on this website and in the INKJETPRINT app."
      />
      <section className="section">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <div className="note" style={{ marginBottom: 24 }}>
            <b>Interim summary.</b> This page is a short summary only. It is pending review by our lawyer and will be replaced by the full privacy policy.
            Until then, nothing here limits or replaces your rights under Australian privacy law.
          </div>

          <h2>Who we are</h2>
          <p>
            {BRAND.legalName} (ABN {BRAND.abn}), {BRAND.address}. In this summary, &ldquo;we&rdquo; means {BRAND.name}.
          </p>

          <h2 style={{ marginTop: 36 }}>What information we collect</h2>
          <p>At a high level, depending on how you use the website and app, we may hold:</p>
          <ul style={{ paddingLeft: 20, display: "grid", gap: 6 }}>
            <li><b>Account details</b> — your name, work email, mobile number (if you give it) and your role in a business.</li>
            <li><b>Business details</b> — business name, ABN, sites and team members, so we can approve accounts and prepare quotes.</li>
            <li><b>Quotes, orders and printers</b> — requests you make and the printers you register.</li>
            <li><b>Support tickets</b> — what you tell us about a problem, plus any photos or files you attach.</li>
            <li><b>Enquiries</b> — details you send through contact or enquiry forms, and your consent choices.</li>
            <li><b>Cookies and session data</b> — a sign-in session cookie so you stay signed in, and basic technical data needed to run the service securely.</li>
          </ul>

          <h2 style={{ marginTop: 36 }}>Prices</h2>
          <p>
            Public pages on this website never show account prices. Prices are shown only to signed-in users of approved business accounts who are allowed to see them.
          </p>

          <h2 style={{ marginTop: 36 }}>Marketing email</h2>
          <p>
            We only send news and offers if you have opted in, and you can unsubscribe at any time using the link in each email.
          </p>

          <h2 style={{ marginTop: 36 }}>Privacy requests</h2>
          <p>
            To ask what we hold about you, to correct it, or to request deletion, contact us:
          </p>
          <p>
            Email <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a><br />
            Phone <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a><br />
            Post {BRAND.legalName}, {BRAND.address}
          </p>
          <p className="small muted">Signed-in users can also delete their account from the app or from account settings.</p>

          <h2 style={{ marginTop: 36 }}>Existing company site</h2>
          <p>
            For reference, our main company website also publishes a privacy page:{" "}
            <a href={`${BRAND.website}/privacy`} target="_blank" rel="noreferrer">{BRAND.website.replace(/^https?:\/\//, "")}/privacy</a>.
          </p>

          <div className="row" style={{ marginTop: 24 }}>
            <Link className="btn" href="/terms">Terms of use</Link>
            <Link className="btn primary" href="/contact">Contact us</Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
