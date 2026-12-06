"use client";
/** One order: payment status, invoice link, tracking. */
import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import type { QuoteLine } from "@ijp/shared";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { aud, date, dateTime, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

type OrderDetail = {
  id: string;
  status: string;
  paymentMethod: string;
  xeroInvoiceNumber: string | null;
  xeroOnlineInvoiceUrl: string | null;
  paidAt: string | null;
  dispatchedAt: string | null;
  carrier: string | null;
  trackingNo: string | null;
  trackingUrl: string | null;
  createdAt: string;
  totalCents: number | null;
  quote: { id: string; requestNo: string; xeroQuoteNumber: string | null; lines: QuoteLine[] | null; poNumber: string | null; acceptedByName: string | null };
};

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready, canSeeMoney } = useMe(`/account/orders/${id}`);
  const order = useQuery({ queryKey: ["order", id], queryFn: () => api.orders.get(id) as unknown as Promise<OrderDetail>, enabled: ready });
  const o = order.data;

  return (
    <div style={{ maxWidth: 860 }}>
      <PortalHead title={o ? o.quote.requestNo : "Order"} back={{ href: "/account/orders", label: "Orders" }} sub={o ? `Created ${date(o.createdAt)}` : undefined}>
        {o && <Pill value={o.status} />}
      </PortalHead>
      <Problem error={order.error} />
      {!o ? (
        order.isError ? null : <p className="muted">{ready ? "Loading…" : "Orders are available once your business account is approved."}</p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {o.status === "payment_failed" && (
            <div className="err">The payment didn&apos;t go through. We&apos;ll send an invoice link instead — or call us if you need it sooner.</div>
          )}
          <Card title="Payment">
            <p style={{ marginTop: 0 }}>
              Method: <b>{label(o.paymentMethod)}</b> · Status: <Pill value={o.status} />
              {o.paidAt ? <> · Paid {dateTime(o.paidAt)}</> : null}
            </p>
            {canSeeMoney && o.totalCents != null && <p style={{ margin: "0 0 8px" }}>Total inc GST: <b>{aud(o.totalCents)}</b></p>}
            {o.xeroInvoiceNumber && <p className="small muted" style={{ margin: "0 0 8px" }}>Invoice {o.xeroInvoiceNumber}</p>}
            {o.xeroOnlineInvoiceUrl ? (
              <a className="btn" href={o.xeroOnlineInvoiceUrl} target="_blank" rel="noopener noreferrer">View / pay invoice</a>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>The invoice link appears here once Xero has created it.</p>
            )}
          </Card>
          <Card title="Dispatch">
            {o.trackingNo ? (
              <p style={{ margin: 0 }}>
                {o.carrier ? `${o.carrier} · ` : ""}
                {o.trackingUrl ? <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer">{o.trackingNo}</a> : o.trackingNo}
                {o.dispatchedAt ? ` · dispatched ${date(o.dispatchedAt)}` : ""}
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Not dispatched yet. Tracking appears here once it ships.</p>
            )}
          </Card>
          {canSeeMoney && o.quote.lines && (
            <Card title="Items" right={<Link className="btn sm" href={`/account/quotes/${o.quote.id}`}>View quote</Link>}>
              <Table
                rows={o.quote.lines}
                cols={[
                  { key: "d", label: "Description", render: (l) => l.description },
                  { key: "q", label: "Qty", num: true, render: (l) => l.qty },
                  { key: "a", label: "Amount", num: true, render: (l) => aud(l.amountCents) },
                ]}
              />
              {o.quote.poNumber && <p className="small muted" style={{ marginBottom: 0 }}>PO number {o.quote.poNumber}</p>}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
