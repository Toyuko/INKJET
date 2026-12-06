import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHero, StoreButtons, CtaBand } from "@/components/site";

export const metadata: Metadata = {
  title: "Become an agent",
  description: "Become an INKJETPRINT agent — referral link, lead protection and commission on paid printer and machine sales.",
  alternates: { canonical: "/agent" },
};

export default function AgentPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Agents"
        title="Become an INKJETPRINT agent"
        lead="Refer manufacturers who need coding and marking. You get a referral link, lead protection when we accept your lead, and commission on paid printer and machine sales."
        actions={
          <>
            <Link className="btn primary" href="/sign-in">Create an account</Link>
            <Link className="btn" href="/agent/apply">Application steps</Link>
            <Link className="btn" href="/agent/portal">Agent portal</Link>
            <Link className="btn" href="/contact?topic=agent">Talk to us</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <div className="grid3">
            <div className="feature"><h3>1. Create an agent account</h3><p>Sign up with your ABN and choose “I want to become an agent”.</p></div>
            <div className="feature"><h3>2. Apply in the app</h3><p>Answer the onboarding questions and accept the agent agreement. We approve agents personally.</p></div>
            <div className="feature"><h3>3. Share and track</h3><p>Use your referral link, register leads, and embed the product showcase. Track deals and commission in the Agent portal.</p></div>
          </div>
          <div className="note" style={{ marginTop: 22 }}>
            Quotes you refer show the customer a short note that an agent may receive commission from INKJETPRINT.
            Allocations, enquiry pins, advertising campaigns, earnings and payout requests, and your website kit are available in the <Link href="/agent/portal">agent portal</Link> after we approve your application.
          </div>
          <div style={{ marginTop: 22 }}>
            <StoreButtons desktop={false} />
          </div>
        </div>
      </section>
      <CtaBand
        title="Ready to apply?"
        lead="Start with an account, then complete the agent application in the INKJETPRINT app."
        primary={<Link className="btn primary" href="/register">Register</Link>}
        secondary={<a className="btn" href="inkjetprint://agent/apply">Open in the app</a>}
      />
    </Page>
  );
}
