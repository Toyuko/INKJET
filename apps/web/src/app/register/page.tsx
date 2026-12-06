import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT } from "@ijp/shared";
import { Page, PageHero, StoreButtons } from "@/components/site";

export const metadata: Metadata = {
  title: "Register your business",
  description: "Create an INKJETPRINT account, verify your email, add your business with its ABN, then get approved to see account prices and request quotes.",
  alternates: { canonical: "/register" },
};

export default function RegisterPage() {
  return (
    <Page>
      <PageHero
        eyebrow="Register"
        title="Register your business"
        lead="Three steps to an approved INKJETPRINT business account — quotes, orders, printers and support in one place."
        actions={
          <>
            <Link className="btn primary" href="/sign-in?mode=up">Create an account</Link>
            <Link className="btn" href="/sign-in">I already have an account</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap" style={{ maxWidth: 920 }}>
          <div className="grid3" style={{ marginBottom: 24 }}>
            <div className="feature">
              <h3>1. Verify your email</h3>
              <p>Create your sign-in with your work email. We send a verification link — business registration stays locked until you open it.</p>
            </div>
            <div className="feature">
              <h3>2. Add your business</h3>
              <p>Enter your ABN and business details, and choose whether you are a customer or an agent. You can do this on the web or in the app.</p>
            </div>
            <div className="feature">
              <h3>3. Get approved</h3>
              <p>We check each new business before it goes live. Once approved you can see your account price, request quotes and open support tickets.</p>
            </div>
          </div>

          <div className="note">
            Public pages never show prices. Prices appear only after sign-in for approved business accounts, and quotes are issued through Xero.
          </div>

          <div className="row" style={{ marginTop: 22 }}>
            <Link className="btn primary" href="/sign-in?mode=up">Create an account</Link>
            <Link className="btn" href="/agent">Become an agent</Link>
            <Link className="btn" href="/contact">Talk to us first</Link>
          </div>
          <div style={{ marginTop: 18 }}>
            <StoreButtons desktop={false} />
          </div>
          <p className="small muted" style={{ marginTop: 18 }}>
            Need help registering? Call {CONTACT.supportPhone}. See our interim{" "}
            <Link href="/terms">terms</Link> and <Link href="/privacy">privacy</Link> summaries.
          </p>
        </div>
      </section>
    </Page>
  );
}
