import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT } from "@ijp/shared";
import { Page, PageHero, CtaBand } from "@/components/site";
import { SERVICE_SEED } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Services",
  description: "Installation, commissioning, training, support visits, sample prints, trials and line integration from INKJETPRINT.",
  alternates: { canonical: "/services" },
};

const GROUPS = [
  {
    title: "Install and commission",
    items: ["Installation and commissioning", "Line integration", "FAT at Lane Cove West"],
  },
  {
    title: "Training and trials",
    items: ["Operator training", "21-day free trial", "Sample print service"],
  },
  {
    title: "Support",
    items: ["Remote support session", "On-site service visit"],
  },
] as const;

export default function ServicesPage() {
  const byName = new Map(SERVICE_SEED.map((s) => [s.name, s]));

  return (
    <Page>
      <PageHero
        eyebrow="Services"
        title="Services for your coding line"
        lead="Verified service offerings from the INKJETPRINT catalogue. Specific schedules and commercial terms are confirmed on enquiry — we do not publish invented turnaround times here."
        actions={
          <>
            <Link className="btn primary" href="/contact">Enquire about a service</Link>
            <a className="btn" href={`tel:${CONTACT.supportPhoneIntl}`}>Call {CONTACT.supportPhone}</a>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          {GROUPS.map((g) => (
            <div key={g.title} style={{ marginBottom: 36 }}>
              <h2>{g.title}</h2>
              <div className="features" style={{ marginTop: 14 }}>
                {g.items.map((name) => {
                  const s = byName.get(name);
                  return (
                    <div className="feature" key={name}>
                      <h3>{name}</h3>
                      <p>{s?.shortDescription ?? "Available on enquiry — contact INKJETPRINT for details."}</p>
                      {s ? (
                        <Link className="btn sm" style={{ marginTop: 10 }} href={`/products/${s.slug}`}>View catalogue entry</Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="note">
            Cartridge handling, warranty registration and day-to-day support are also covered in the INKJETPRINT app and customer portal.
            For urgent line stoppages, call {CONTACT.supportPhone}.
          </div>
        </div>
      </section>
      <CtaBand
        title="Need a service quote?"
        lead="Tell us your printer model, site and what you need done. We’ll confirm availability with the team."
        primary={<Link className="btn primary" href="/contact?topic=services">Contact services</Link>}
        secondary={<Link className="btn" href="/support">Support overview</Link>}
      />
    </Page>
  );
}
