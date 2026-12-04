import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTACT } from "@ijp/shared";
import { Page, PageHero } from "@/components/site";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${BRAND.name} — ${CONTACT.supportPhone}, ${CONTACT.salesEmail}, ${BRAND.address}.`,
  alternates: { canonical: "/contact" },
};

type Props = { searchParams: Promise<{ product?: string; topic?: string }> };

export default async function ContactPage({ searchParams }: Props) {
  const sp = await searchParams;

  return (
    <Page>
      <PageHero
        eyebrow="Contact"
        title="Talk to INKJETPRINT"
        lead="Sales enquiries, product questions and quote requests. Line stopped? Call support first."
      />
      <section className="section">
        <div className="wrap grid2" style={{ alignItems: "start" }}>
          <div>
            <h2>Details</h2>
            <div className="features">
              <div className="feature">
                <h3>Phone / WhatsApp</h3>
                <p>
                  <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a><br />
                  <a href={CONTACT.whatsapp}>WhatsApp</a>
                </p>
              </div>
              <div className="feature">
                <h3>Email</h3>
                <p>
                  Sales: <a href={`mailto:${CONTACT.salesEmail}`}>{CONTACT.salesEmail}</a><br />
                  Team: <a href={`mailto:${CONTACT.robinEmail}`}>{CONTACT.robinEmail}</a>
                </p>
              </div>
              <div className="feature">
                <h3>Address</h3>
                <p>{BRAND.address}</p>
              </div>
              <div className="feature">
                <h3>Existing customers</h3>
                <p>
                  <Link href="/sign-in">Sign in</Link> for account pricing, quotes and support tickets in the portal or app.
                </p>
              </div>
            </div>
          </div>
          <ContactForm product={sp.product} topic={sp.topic} />
        </div>
      </section>
    </Page>
  );
}
