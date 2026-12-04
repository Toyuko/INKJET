"use client";
import Link from "next/link";
import { useAdmin } from "@/lib/admin";
import { Card, Head, Problem } from "@/components/ui";

type Dashboard = Record<string, number>;

const TILES: { key: keyof Dashboard; label: string; href: string; hot?: boolean }[] = [
  { key: "lineStopped", label: "Line stopped tickets", href: "/admin/support", hot: true },
  { key: "approvalsInbox", label: "Items in approvals inbox", href: "/admin/approvals", hot: true },
  { key: "awaitingApproval", label: "Businesses awaiting approval", href: "/admin/approvals?tab=businesses" },
  { key: "quoteQueue", label: "Quotes to price", href: "/admin/quotes" },
  { key: "openRfqs", label: "Open requests for quote", href: "/admin/rfqs" },
  { key: "openTickets", label: "Open support tickets", href: "/admin/support" },
  { key: "videosToReview", label: "Videos to review", href: "/admin/videos" },
  { key: "gatewaysOffline", label: "Site Gateways offline", href: "/admin/fleet" },
  { key: "quotesThisWeek", label: "Quotes in the last 7 days", href: "/admin/quotes?status=sent" },
];

export default function Dashboard() {
  const d = useAdmin<Dashboard>("/dashboard");
  const display = (key: string) => {
    if (d.isLoading) return "…";
    if (d.error || !d.data) return "—";
    return d.data[key] ?? 0;
  };
  return (
    <>
      <Head title="Dashboard" sub="Live counts from the database — what needs doing today." />
      <Problem error={d.error} />
      {!d.isLoading && !d.error && d.data && (d.data.approvalsInbox ?? 0) === 0 && (d.data.quoteQueue ?? 0) === 0 && (d.data.openTickets ?? 0) === 0 && (
        <div className="note" style={{ marginBottom: 14 }}>Inbox is clear — no approvals, quotes to price, or open tickets right now.</div>
      )}
      <div className="grid4">
        {TILES.map((t) => {
          const shown = display(t.key);
          const hot = t.hot && typeof shown === "number" && shown > 0;
          return (
            <Link key={t.key} href={t.href} className={`stat ${hot ? "hot" : ""}`}>
              <b>{shown}</b>
              <span>{t.label}</span>
            </Link>
          );
        })}
      </div>
      <div style={{ marginTop: 16 }}>
        <Card title="Ground rules">
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>Prices never leave the server for public pages, shares or customers without price permission.</li>
            <li>Never state a warranty period for ANSER cartridges. Mishandled, damaged, dropped or dried-out (unclipped) cartridges are out of warranty immediately.</li>
            <li>Card numbers stay with Stripe. Xonnect and Net Commander keys are never stored in the app.</li>
            <li>Team chats are private to the customer. Printer status is only visible here if the customer turned on sharing.</li>
            <li>Nothing in the cloud starts or stops a printer.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
