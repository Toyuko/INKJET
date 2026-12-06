"use client";
/** All quotes for the signed-in business. Totals only for members who may see money. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { aud, date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function QuotesPage() {
  const router = useRouter();
  const { ready, canSeeMoney } = useMe("/account/quotes");
  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });

  return (
    <>
      <PortalHead title="Quotes" back={{ href: "/account", label: "Account" }} sub="Accept or decline quotes that are waiting for you. Quotes are also emailed from Xero." />
      {!ready ? (
        <div className="note">Quotes are available once your business account is approved.</div>
      ) : (
        <Card>
          {!canSeeMoney && <p className="small muted" style={{ marginTop: 0 }}>Quotes are shown to owners, purchasers and people with price permission. Ask your account owner if you need access.</p>}
          <Table
            rows={quotes.data}
            empty="No quotes yet. Request one from a product page or the app shop."
            onRow={(q) => router.push(`/account/quotes/${q.id}`)}
            cols={[
              { key: "no", label: "Request", render: (q) => <><Link href={`/account/quotes/${q.id}`}><b>{q.requestNo}</b></Link>{q.xeroNumber && <div className="small muted">{q.xeroNumber}</div>}</> },
              { key: "items", label: "Items", render: (q) => q.itemsLabel },
              { key: "status", label: "Status", render: (q) => <Pill value={q.status} /> },
              { key: "date", label: "Requested", render: (q) => date(q.createdAt) },
              { key: "exp", label: "Expires", render: (q) => (q.expiresAt ? date(q.expiresAt) : "—") },
              { key: "total", label: "Total inc GST", num: true, render: (q) => (!canSeeMoney || q.totalCents == null ? <span className="muted">—</span> : aud(q.totalCents)) },
            ]}
          />
          <Problem error={quotes.error} />
        </Card>
      )}
    </>
  );
}
