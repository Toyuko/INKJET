"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CONTACT } from "@ijp/shared";

type State = "success" | "invalid" | "expired" | "already" | "error" | "loading";

function classify(params: URLSearchParams): State {
  const error = (params.get("error") || params.get("err") || "").toLowerCase();
  if (!error) return "success";
  if (error.includes("expired")) return "expired";
  if (error.includes("already") || error.includes("verified")) return "already";
  if (error.includes("invalid") || error.includes("token")) return "invalid";
  return "error";
}

function VerifyBody() {
  const params = useSearchParams();
  const state = useMemo(() => classify(params), [params]);

  const copy: Record<State, { title: string; body: string; cta: { href: string; label: string } }> = {
    loading: { title: "Checking…", body: "Confirming your email.", cta: { href: "/sign-in", label: "Sign in" } },
    success: {
      title: "Email verified",
      body: "Your INKJETPRINT account email is confirmed. Sign in to continue — business approval is a separate step after you add your ABN.",
      cta: { href: "/sign-in", label: "Continue to sign in" },
    },
    already: {
      title: "Already verified",
      body: "This email is already confirmed. You can sign in.",
      cta: { href: "/sign-in", label: "Sign in" },
    },
    expired: {
      title: "Link expired",
      body: "That verification link has expired. Sign in and use Resend verification, or create the account again if needed.",
      cta: { href: "/sign-in?mode=up", label: "Back to sign in" },
    },
    invalid: {
      title: "Link not valid",
      body: "That verification link is invalid or has already been used. Request a new link from the sign-in page.",
      cta: { href: "/sign-in", label: "Back to sign in" },
    },
    error: {
      title: "Something went wrong",
      body: `We could not finish verification. Try again, or call ${CONTACT.supportPhone}.`,
      cta: { href: "/sign-in", label: "Back to sign in" },
    },
  };

  const view = copy[state];

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{view.title}</h2>
      <p>{view.body}</p>
      <p style={{ marginBottom: 0 }}>
        <Link className="btn primary" href={view.cta.href}>
          {view.cta.label}
        </Link>
      </p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--black)", padding: "48px 20px" }}>
      <div style={{ maxWidth: 420, margin: "0 auto" }}>
        <Link href="/" className="logo" style={{ display: "block", marginBottom: 18 }}>
          INKJET<span>PRINT</span>
        </Link>
        <Suspense fallback={<div className="card">Checking…</div>}>
          <VerifyBody />
        </Suspense>
      </div>
    </div>
  );
}
