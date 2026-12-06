"use client";
/** Orders created when a quote is accepted. Payment and dispatch status come straight from the API. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { aud, date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function OrdersPage() {
  const router = useRouter();
  const { ready, canSeeMoney } = useMe("/account/orders");
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => api.orders.list(), enabled: ready });

  return (
    <>
      <PortalHead title="Orders" back={{ href: "/account", label: "Account" }} sub="Created when you accept a quote." />
      {!ready ? (
        <div className="note">Orders are available once your business account is approved.</div>
      ) : (
        <Card>
          <Table
            rows={orders.data}
            empty="No orders yet."
            onRow={(o) => router.push(`/account/orders/${o.id}`)}
            cols={[
              { key: "no", label: "Request", render: (o) => <><Link href={`/account/orders/${o.id}`}><b>{o.requestNo}</b></Link>{o.xeroInvoiceNumber && <div className="small muted">{o.xeroInvoiceNumber}</div>}</> },
              { key: "s", label: "Status", render: (o) => <Pill value={o.status} /> },
              { key: "p", label: "Payment", render: (o) => label(o.paymentMethod) },
              {
                key: "tr",
                label: "Tracking",
                render: (o) =>
                  o.trackingNo ? (
                    o.trackingUrl ? (
                      <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{o.carrier ? `${o.carrier} ` : ""}{o.trackingNo}</a>
                    ) : (
                      `${o.carrier ?? ""} ${o.trackingNo}`
                    )
                  ) : (
                    "—"
                  ),
              },
              { key: "d", label: "Created", render: (o) => date(o.createdAt) },
              { key: "t", label: "Total", num: true, render: (o) => (!canSeeMoney || o.totalCents == null ? <span className="muted">—</span> : aud(o.totalCents)) },
            ]}
          />
          <Problem error={orders.error} />
        </Card>
      )}
    </>
  );
}
