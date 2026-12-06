import type { Metadata } from "next";
import Link from "next/link";
import { Page, StoreButtons } from "@/components/site";

export const metadata: Metadata = {
  title: "Become an agent",
  description: "Refer manufacturers who need coding and marking. Get a referral link, lead protection and commission on paid printer and machine sales. Apply in the INKJETPRINT app.",
  alternates: { canonical: "/agent/apply" },
};

export default function AgentApply() {
  return (
    <Page>
      <div className="wrap section" style={{ maxWidth: 820 }}>
        <h1>Become an INKJETPRINT agent</h1>
        <p className="lead">Refer manufacturers who need coding and marking. You get a referral link, lead protection when we accept your lead, commission on paid printer and machine sales, and a no-price website kit for your own site.</p>
        <div className="grid3" style={{ margin: "24px 0" }}>
          <div className="feature"><h3>1. Create an agent account</h3><p>Sign up with your ABN and choose &ldquo;I want to become an agent&rdquo;.</p></div>
          <div className="feature"><h3>2. Apply in the app</h3><p>Answer the onboarding questions and accept the agent agreement. We approve agents personally.</p></div>
          <div className="feature"><h3>3. Share and track</h3><p>Use your referral link, register leads, and embed the product showcase. Track deals and commission in the <Link href="/agent/portal">agent portal</Link>.</p></div>
        </div>
        <div className="note">Quotes you refer show the customer a short note that an agent may receive commission from INKJETPRINT. Allocations, enquiry pins, advertising campaigns, earnings and payout requests, and your website kit are available in the <Link href="/agent/portal">agent portal</Link> after we approve your application.</div>
        <div className="row" style={{ marginTop: 22 }}>
          <Link className="btn primary" href="/sign-in?mode=up">Create an account</Link>
          <Link className="btn" href="/account/onboarding?type=agent">Add your business on the web</Link>
          <a className="btn" href="inkjetprint://agent/apply">Open application in the app</a>
        </div>
        <div style={{ marginTop: 18 }}>
          <StoreButtons desktop={false} />
        </div>
      </div>
    </Page>
  );
}
