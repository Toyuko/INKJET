"use client";
/** Signed-in portal chrome for /account and /agent/portal: top bar, section nav, auth redirect and gating. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { useMe, isAuthError } from "@/lib/portal";
import { Card, Problem } from "@/components/ui";

type NavItem = { href: string; label: string; exact?: boolean };

function Chrome({ home, items, extra, children }: { home: string; items: NavItem[]; extra?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const on = (i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`));
  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href={home} className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            {extra}
            <a className="hide-sm" href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
            <button className="btn sm" onClick={async () => (await authClient.signOut(), router.replace("/"))}>Sign out</button>
          </nav>
        </div>
      </header>
      <div className="portal-nav">
        <nav className="in" aria-label="Sections">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className={on(i) ? "on" : undefined} aria-current={on(i) ? "page" : undefined}>{i.label}</Link>
          ))}
        </nav>
      </div>
      <div className="wrap" style={{ padding: "28px 20px 60px" }}>{children}</div>
    </div>
  );
}

const ACCOUNT_ALL: NavItem[] = [
  { href: "/account", label: "Dashboard", exact: true },
  { href: "/account/quotes", label: "Quotes" },
  { href: "/account/rfqs", label: "RFQs" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/printers", label: "Printers" },
  { href: "/account/rewards", label: "Rewards" },
  { href: "/account/sites", label: "Sites" },
  { href: "/account/team", label: "Team" },
  { href: "/account/downloads", label: "Downloads" },
  { href: "/account/support", label: "Support" },
  { href: "/account/care-guide", label: "Care guide" },
  { href: "/account/settings", label: "Settings" },
];
const ACCOUNT_BASIC: NavItem[] = [ACCOUNT_ALL[0]!, ACCOUNT_ALL[ACCOUNT_ALL.length - 1]!];

export function AccountShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data, ready, me, allow } = useMe(path || "/account");
  const authFailed = me.isError && isAuthError(me.error);
  const apiDown = me.isError && !authFailed;
  return (
    <Chrome
      home="/account"
      items={ready ? ACCOUNT_ALL : ACCOUNT_BASIC}
      extra={
        <>
          {allow("agent_leads") && <Link href="/agent/portal">Agent portal</Link>}
          {data?.staff.isStaff && <Link href="/admin">Admin</Link>}
        </>
      }
    >
      {me.isLoading || authFailed || (me.isSuccess && me.data === null) ? (
        <p className="muted">Checking your sign-in…</p>
      ) : apiDown ? (
        <>
          <Problem error={me.error} />
          <div className="note">
            <b>Account services need the API.</b> This Vercel preview is serving the website only. Sign-in and account data will work after a staging API URL is set in <code>API_URL</code>.
          </div>
        </>
      ) : (
        children
      )}
    </Chrome>
  );
}

const AGENT_NAV: NavItem[] = [
  { href: "/agent/portal", label: "Dashboard", exact: true },
  { href: "/agent/portal/leads", label: "Leads" },
  { href: "/agent/portal/allocations", label: "Allocations" },
  { href: "/agent/portal/pins", label: "Pins" },
  { href: "/agent/portal/campaigns", label: "Campaigns" },
  { href: "/agent/portal/commissions", label: "Commissions" },
  { href: "/agent/portal/earnings", label: "Earnings" },
  { href: "/agent/portal/website-kit", label: "Website kit" },
  { href: "/agent/portal/news", label: "News" },
];

function ApplyCta({ title, body }: { title: string; body: ReactNode }) {
  return (
    <Card title={title}>
      <p style={{ marginTop: 0 }}>{body}</p>
      <div className="row">
        <Link className="btn primary" href="/agent/apply">How to apply</Link>
        <a className="btn" href="inkjetprint://agent/apply">Open application in the app</a>
        <Link className="btn" href="/agent">About the agent programme</Link>
      </div>
    </Card>
  );
}

export function AgentShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data, me, allow } = useMe(path || "/agent/portal");
  const authFailed = me.isError && isAuthError(me.error);
  const eligible = allow("agent_leads");
  const status = useQuery({ queryKey: ["agent-status"], queryFn: () => api.agents.status(), enabled: eligible });
  const approved = status.data?.profile?.status === "approved";

  let body: ReactNode;
  if (me.isLoading || authFailed || (me.isSuccess && me.data === null)) {
    body = <p className="muted">Checking your sign-in…</p>;
  } else if (me.isError) {
    body = <Problem error={me.error} />;
  } else if (!data?.business) {
    body = <ApplyCta title="Become an agent" body="Add your business with its ABN and choose “I want to become an agent”, then complete the agent application." />;
  } else if (!eligible) {
    body = data.business.approved
      ? <ApplyCta title="This is the agent portal" body="Your account is a customer account. Agents get a referral link, lead tools and a website kit after INKJETPRINT approves their application." />
      : <div className="note">Thanks — we&apos;re checking your business account. The agent portal opens after approval.</div>;
  } else if (status.isLoading) {
    body = <p className="muted">Loading…</p>;
  } else if (status.isError) {
    body = <Problem error={status.error} />;
  } else if (!approved) {
    body = status.data?.needsApplication || !status.data?.profile ? (
      <ApplyCta title="Finish your agent application" body="We don't have an agent application for this business yet. Complete it with the agreement in the INKJETPRINT app." />
    ) : (
      <div className="note">
        <b>Application {status.data.profile.status}.</b> Your agent application is with INKJETPRINT. Allocations, pins, campaigns, earnings and the website kit become available once it&apos;s approved. Questions? {CONTACT.supportPhone}
      </div>
    );
  } else {
    body = children;
  }

  return (
    <Chrome
      home="/agent/portal"
      items={AGENT_NAV}
      extra={
        <>
          <Link href="/account">Account</Link>
          {data?.staff.isStaff && <Link href="/admin">Admin</Link>}
        </>
      }
    >
      {body}
    </Chrome>
  );
}

/** Page title row used by every portal page: optional back link, title, sub-text and right-side actions. */
export function PortalHead({ title, sub, back, children }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {back && <p className="small muted" style={{ marginTop: 0 }}><Link href={back.href}>← {back.label}</Link></p>}
      <div className="row between" style={{ alignItems: "flex-end", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>{title}</h1>
          {sub && <p className="muted" style={{ margin: "6px 0 0" }}>{sub}</p>}
        </div>
        {children && <div className="row">{children}</div>}
      </div>
    </div>
  );
}