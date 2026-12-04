import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT, WORDING } from "@ijp/shared";
import { Page, PageHero, StoreButtons } from "@/components/site";

export const metadata: Metadata = {
  title: "Support",
  description: "INKJETPRINT customer support — phone, tickets, care guide, printer registration and downloads.",
  alternates: { canonical: "/support" },
};

export default function SupportPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Support"
        title="Customer support"
        lead="Get help with printers, ink, registration and tickets. Urgent line stoppages: call first."
        actions={
          <>
            <a className="btn primary" href={`tel:${CONTACT.supportPhoneIntl}`}>Call {CONTACT.supportPhone}</a>
            <Link className="btn" href="/account/support">Support tickets</Link>
            <Link className="btn" href="/downloads">Downloads</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <div className="features">
            <div className="feature">
              <h3>Phone</h3>
              <p>Call <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a> or message on <a href={CONTACT.whatsapp}>WhatsApp</a>.</p>
            </div>
            <div className="feature">
              <h3>Tickets in the app / portal</h3>
              <p>Signed-in customers can raise tickets with photos and printer status. <Link href="/sign-in">Sign in</Link> to continue.</p>
            </div>
            <div className="feature">
              <h3>Cartridge care</h3>
              <p>{WORDING.cartridgeCare}</p>
              <Link className="btn sm" style={{ marginTop: 10 }} href="/account/care-guide">Care guide</Link>
            </div>
            <div className="feature">
              <h3>Warranty registration</h3>
              <p>{WORDING.printerWarranty}</p>
              <p className="small muted">{WORDING.printerWarrantyExtension}</p>
            </div>
            <div className="feature">
              <h3>Printer Console & NexLink</h3>
              <p>Check status from the app or desktop. Tablet NexLink guidance is on the NexLink page.</p>
              <Link className="btn sm" style={{ marginTop: 10 }} href="/nexlink">NexLink help</Link>
            </div>
            <div className="feature">
              <h3>Services</h3>
              <p>Installation, training, remote sessions and on-site visits — see the services overview.</p>
              <Link className="btn sm" style={{ marginTop: 10 }} href="/services">Services</Link>
            </div>
          </div>
          <div style={{ marginTop: 28 }}>
            <h2>Get the app</h2>
            <p className="lead">Support tools work best in the INKJETPRINT app.</p>
            <StoreButtons />
          </div>
        </div>
      </section>
    </Page>
  );
}
