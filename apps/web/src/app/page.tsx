import type { Metadata } from "next";
import Link from "next/link";
import { Page, StoreButtons } from "@/components/site";
import { MailingListForm } from "@/components/MailingListForm";

export const metadata: Metadata = {
  title: { absolute: "INKJETPRINT — More Than Ink." },
  description:
    "Order ink and parts, register ANSER printers, check printer status and get support — on iPhone, Android, Windows and Mac. Sign in for your business price; public pages never show prices.",
  alternates: { canonical: "/" },
};

const FEATURES = [
  { t: "Your price, your account", d: "Sign in to see your business's prices. Quotes come back from our team as a Xero quote you can accept in the app." },
  { t: "Register printers", d: "Type the serial number and snap the label. 7-year warranty on SPH and NexGen printers. Older ANSER printer out of warranty? Register it working and we add 12 months." },
  { t: "Printer Console", d: "Save each printer by its MAC address. Check ink, alarms and status from your phone, tablet or PC — and open its Web Console in one tap." },
  { t: "Site Gateway", d: "Leave the desktop app running on a site PC and see your printers' status from anywhere. Status only — nothing remote can start or stop a printer." },
  { t: "Xonnect and NexLink", d: "The app checks your PC or tablet first, then gives you the right version — Xonnect for Windows, NexLink 64-bit or 32-bit for Android tablets." },
  { t: "Support that knows your printer", d: "Raise a ticket with photos and the printer's last status attached. Line stopped? Call 0402 028 140." },
  { t: "Team requests", d: "Operators ask for ink, parts or help. Owners approve. Team chat stays private to your business." },
  { t: "Manuals and guides", d: "Every quick-start guide, manual and brochure for the printers you own, in one place." },
];

export default function Home() {
  return (
    <Page>
      <section className="hero">
        <div className="wrap">
          <h1>
            Your coding and marking, <em>in one app.</em>
          </h1>
          <p>Order ink and parts, register your ANSER printers, check every printer's status and get support from INKJETPRINT — on iPhone, Android, Windows and Mac.</p>
          <StoreButtons />
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <h2>What's in it</h2>
          <p className="lead">Built for Australian manufacturers running ANSER SPH, X1, A1 and U2 printers.</p>
          <div className="features">
            {FEATURES.map((f) => (
              <div className="feature" key={f.t}>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <h2>Get special offers by email</h2>
          <p className="lead">New ANSER products, app-only deals and event invites. We email a confirm link first (double opt-in). Unsubscribe any time.</p>
          <MailingListForm />
        </div>
      </section>
      <section className="section alt">
        <div className="wrap row between">
          <div>
            <h2>Already a customer?</h2>
            <p className="lead" style={{ margin: 0 }}>Create your account with your ABN. We approve new businesses within one business day.</p>
          </div>
          <div className="row">
            <Link className="btn primary" href="/sign-in">Sign in</Link>
            <Link className="btn" href="/agent/apply">Become an agent</Link>
          </div>
        </div>
      </section>
    </Page>
  );
}
