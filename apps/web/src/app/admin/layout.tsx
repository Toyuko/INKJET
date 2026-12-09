"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, authClient } from "@/lib/api";
import { useAdmin } from "@/lib/admin";

type Item = { href: string; label: string; count?: string; adminOnly?: boolean };
const NAV: { group: string; items: Item[] }[] = [
  { group: "Today", items: [{ href: "/admin", label: "Dashboard" }, { href: "/admin/approvals", label: "Approvals", count: "approvalsInbox" }] },
  { group: "Sales", items: [{ href: "/admin/quotes", label: "Quote queue", count: "quoteQueue" }, { href: "/admin/orders", label: "Orders" }, { href: "/admin/rfqs", label: "Requests for quote", count: "openRfqs" }, { href: "/admin/customers", label: "Customers", count: "awaitingApproval" }] },
  { group: "Catalogue", items: [{ href: "/admin/catalogue", label: "Products" }, { href: "/admin/pricing", label: "Pricing", adminOnly: true }, { href: "/admin/documents", label: "Documents" }, { href: "/admin/videos", label: "Videos", count: "videosToReview" }] },
  { group: "Service", items: [{ href: "/admin/support", label: "Support", count: "openTickets" }, { href: "/admin/equipment", label: "Equipment & QR" }, { href: "/admin/installed-base", label: "Installed base" }, { href: "/admin/fleet", label: "Printer fleet (v3)", count: "gatewaysOffline" }] },
  { group: "Growth", items: [{ href: "/admin/rewards", label: "Rewards & vouchers", adminOnly: true }, { href: "/admin/referrals", label: "Referrals" }, { href: "/admin/uploads", label: "Uploads" }, { href: "/admin/commissions", label: "Agent commission", adminOnly: true }, { href: "/admin/allocations", label: "Allocations & area", adminOnly: true }, { href: "/admin/campaigns", label: "Campaigns & agent news" }, { href: "/admin/mailing-list", label: "Mailing list" }, { href: "/admin/reports", label: "Reports", adminOnly: true }] },
  { group: "Settings", items: [{ href: "/admin/staff", label: "Staff & audit", adminOnly: true }, { href: "/admin/integrations", label: "Integrations", adminOnly: true }] },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  const isStaff = !!me.data?.staff.isStaff;
  const isAdmin = !!me.data?.staff.isAdmin;
  const counts = useAdmin<Record<string, number>>("/dashboard", isStaff);

  if (me.isLoading) {
    return (
      <div className="narrow">
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>Checking staff access…</p>
        </div>
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="narrow">
        <div className="card">
          <h1 style={{ marginTop: 0, fontSize: 22 }}>Admin unavailable</h1>
          <p>The API is not connected on this preview, or your session could not be verified. Staff tools need a staging API.</p>
          <Link className="btn" href="/sign-in?next=/admin">Sign in</Link>
        </div>
      </div>
    );
  }
  if (!isStaff)
    return (
      <div className="narrow">
        <div className="card">
          <h1 style={{ marginTop: 0, fontSize: 22 }}>Staff only</h1>
          <p>This area is for the INKJETPRINT team.</p>
          <Link className="btn" href="/account">Back to your account</Link>
        </div>
      </div>
    );

  return (
    <div className="admin">
      <aside>
        <Link href="/admin" className="logo">INKJET<span>PRINT</span></Link>
        <div className="tag">Admin · {isAdmin ? "Admin" : "Staff"}</div>
        {NAV.map((g) => (
          <div key={g.group}>
            <div className="group">{g.group}</div>
            {g.items
              .filter((i) => isAdmin || !i.adminOnly)
              .map((i) => {
                const on = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
                const n = i.count ? counts.data?.[i.count] : undefined;
                return (
                  <Link key={i.href} href={i.href} className={on ? "on" : ""}>
                    {i.label}
                    {!!n && <span className="count">{n}</span>}
                  </Link>
                );
              })}
          </div>
        ))}
        <div style={{ flex: 1 }} />
        <div className="small" style={{ padding: "12px", color: "#888" }}>
          {me.data?.user.name}
          <br />
          <button className="btn sm" style={{ marginTop: 8 }} onClick={async () => (await authClient.signOut(), router.replace("/"))}>Sign out</button>
        </div>
      </aside>
      <main id="main">{children}</main>
    </div>
  );
}
