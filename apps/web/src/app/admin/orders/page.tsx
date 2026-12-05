"use client";
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { aud, date, label } from "@/lib/format";
import { Card, Field, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function OrdersPage() {
  const q = useAdmin<{ o: any; biz: string; q: any }[]>("/orders");
  const [edit, setEdit] = useState<{ id: string; carrier: string; trackingNo: string } | null>(null);
  const dispatch = useAdminAction((b: { id: string; carrier: string; trackingNo: string }) =>
    admin.patch(`/orders/${b.id}`, { status: "dispatched", carrier: b.carrier, trackingNo: b.trackingNo }),
  );
  const refund = useAdminAction((id: string) => admin.post(`/orders/${id}/refund`, { reason: "requested_by_customer" }));

  return (
    <>
      <Head title="Orders" sub="Orders created when a customer accepts a quote. Dispatch and tracking notify the customer. Stripe refunds are test-mode only until live is approved." />
      <Problem error={q.error ?? dispatch.error ?? refund.error} />
      <Card>
        <Table
          rows={q.data}
          empty="No orders yet."
          cols={[
            {
              key: "b",
              label: "Business",
              render: (x) => (
                <>
                  <b>{x.biz}</b>
                  <div className="small muted">{x.q.requestNo}{x.o.xeroInvoiceNumber ? ` · ${x.o.xeroInvoiceNumber}` : ""}</div>
                </>
              ),
            },
            { key: "t", label: "Total", num: true, render: (x) => (x.q.totalCents != null ? aud(x.q.totalCents) : "—") },
            { key: "p", label: "Pay", render: (x) => label(x.o.paymentMethod) },
            { key: "s", label: "Status", render: (x) => <Pill value={x.o.status} /> },
            {
              key: "tr",
              label: "Tracking",
              render: (x) => (x.o.trackingNo ? `${x.o.carrier ?? ""} ${x.o.trackingNo}` : "—"),
            },
            { key: "d", label: "Created", render: (x) => date(x.o.createdAt) },
            {
              key: "x",
              label: "",
              render: (x) => (
                <div className="row">
                  <button className="btn sm" type="button" onClick={() => setEdit({ id: x.o.id, carrier: x.o.carrier ?? "Australia Post", trackingNo: x.o.trackingNo ?? "" })}>
                    Dispatch
                  </button>
                  {x.o.stripePaymentIntentId && x.o.status === "paid" ? (
                    <button className="btn sm danger" type="button" disabled={refund.isPending} onClick={() => refund.mutate(x.o.id)}>
                      Refund (test)
                    </button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </Card>
      {edit ? (
        <Card title="Dispatch">
          <Field label="Carrier">
            <input value={edit.carrier} onChange={(e) => setEdit({ ...edit, carrier: e.target.value })} />
          </Field>
          <Field label="Tracking number">
            <input value={edit.trackingNo} onChange={(e) => setEdit({ ...edit, trackingNo: e.target.value })} />
          </Field>
          <div className="row" style={{ marginTop: 12 }}>
            <button
              className="btn primary"
              type="button"
              disabled={dispatch.isPending || !edit.trackingNo.trim()}
              onClick={() => {
                dispatch.mutate(edit, { onSuccess: () => { setEdit(null); void q.refetch(); } });
              }}
            >
              Mark dispatched
            </button>
            <button className="btn" type="button" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        </Card>
      ) : null}
    </>
  );
}
