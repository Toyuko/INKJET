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
        <p className="lead">Refer manufacturers who need coding and marking. You get your own referral link and QR code, lead protection when we accept your lead, and commission on paid printer and machine sales.</p>
        <div className="grid3" style={{ margin: "24px 0" }}>
          <div className="feature"><h3>1. Apply in the app</h3><p>Create your account with your ABN and choose "I'm an agent".</p></div>
          <div className="feature"><h3>2. Sign the agreement</h3><p>Read and accept the agent agreement in the app. We approve agents personally.</p></div>
          <div className="feature"><h3>3. Start referring</h3><p>Share your link, log leads, and track deals and commission in the Agent portal.</p></div>
        </div>
        <div className="note">Quotes you refer show the customer a short note that an agent may receive commission from INKJETPRINT.</div>
        <div className="row" style={{ marginTop: 22 }}>
          <Link className="btn primary" href="/sign-in">Create an account</Link>
        </div>
        <div style={{ marginTop: 18 }}>
          <StoreButtons desktop={false} />
        </div>
      </div>
    </Page>
  );
}
