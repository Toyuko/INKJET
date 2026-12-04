"use client";
/** Price a quote line by line, then Send (Xero quote → PDF → email + push). GST 10% is added by the API. */
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { aud, date, label } from "@/lib/format";
import { Card, Field, Head, Pill, Problem } from "@/components/ui";

type Line = { productId: string | null; description: string; qty: number; unitCents: number; kind: string; xeroAccount?: string };
/* eslint-disable @typescript-eslint/no-explicit-any */

export default function QuoteEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const q = useAdmin<any>(`/quotes/${id}`);
  const [lines, setLines] = useState<Line[]>([]);
  const [notes, setNotes] = useState("");
  useEffect(() => {
    if (!q.data) return;
    setLines((q.data.lines as Line[] | null)?.map((l) => ({ productId: l.productId, description: l.description, qty: l.qty, unitCents: l.unitCents, kind: l.kind, xeroAccount: l.xeroAccount })) ?? (q.data.requestedItems ?? []).map((r: { productId: string; qty: number }) => ({ productId: r.productId, description: "", qty: r.qty, unitCents: 0, kind: "product" })));
    setNotes(q.data.notes ?? "");
  }, [q.data]);

  const save = useAdminAction(() => admin.patch(`/quotes/${id}`, { lines, notes }));
  const send = useAdminAction(async () => {
    await admin.patch(`/quotes/${id}`, { lines, notes });
    return admin.post(`/quotes/${id}/send`);
  });

  const sub = lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  const gst = Math.round(sub * 0.1);
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  if (!q.data) return <Problem error={q.error} />;
  const d = q.data;
  const editable = ["requested", "draft"].includes(d.status);
  return (
    <>
      <Head title={d.requestNo} sub={<>{d.businessName ? <>{d.businessName} · </> : null}Requested {date(d.createdAt)} · {label(d.source)} · <Pill value={d.status} /></>}>
        <Link className="btn" href="/admin/quotes">Back to queue</Link>
        {d.businessId && <Link className="btn" href={`/admin/customers/${d.businessId}`}>Customer</Link>}
        <button className="btn" disabled={save.isPending || !editable} onClick={() => save.mutate(undefined)}>Save draft</button>
        <button className="btn primary" disabled={send.isPending || !editable || !lines.length || lines.some((l) => !l.description || l.unitCents <= 0 && l.kind !== "credit")} onClick={() => confirm("Send this quote? It goes to Xero as SENT and the customer is emailed and notified.") && send.mutate(undefined)}>
          {send.isPending ? "Sending…" : "Send quote"}
        </button>
      </Head>
      <Problem error={save.error ?? send.error} />
      {send.isSuccess && <div className="note">Queued. The Xero quote number appears here once Xero confirms.</div>}
      {!editable && <div className="note" style={{ marginBottom: 12 }}>This quote is {label(d.status)} — editing and send are locked. Open a new request if you need to re-price.</div>}
      {(d.routeReasons ?? []).length > 0 && <div className="warn" style={{ marginBottom: 12 }}>Sent for review: {d.routeReasons.join(", ")}</div>}
      <Card title="Lines (ex GST)">
        <div className="scroll">
          <table className="list">
            <thead><tr><th>Description</th><th>Kind</th><th className="num">Qty</th><th className="num">Unit $</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td style={{ minWidth: 320 }}><input className="btn" style={{ width: "100%", textAlign: "left", cursor: "text" }} disabled={!editable} value={l.description} onChange={(e) => set(i, { description: e.target.value })} placeholder="Item description as it will show on the Xero quote" /></td>
                  <td>
                    <select className="btn sm" disabled={!editable} value={l.kind} onChange={(e) => set(i, { kind: e.target.value })}>
                      {["product", "consumable", "freight", "service", "trade_in", "voucher", "credit"].map((k) => <option key={k} value={k}>{label(k)}</option>)}
                    </select>
                  </td>
                  <td className="num"><input className="btn sm" type="number" min={1} style={{ width: 70 }} disabled={!editable} value={l.qty} onChange={(e) => set(i, { qty: Math.max(1, Number(e.target.value) || 1) })} /></td>
                  <td className="num"><input className="btn sm" type="number" step="0.01" style={{ width: 110 }} disabled={!editable} value={(l.unitCents / 100).toFixed(2)} onChange={(e) => set(i, { unitCents: Math.round(Number(e.target.value) * 100) })} /></td>
                  <td className="num">{aud(l.unitCents * l.qty)}</td>
                  <td>{editable && <button className="btn sm danger" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4} className="num muted">Subtotal</td><td className="num">{aud(sub)}</td><td /></tr>
              <tr><td colSpan={4} className="num muted">GST</td><td className="num">{aud(gst)}</td><td /></tr>
              <tr><td colSpan={4} className="num"><b>Total</b></td><td className="num"><b>{aud(sub + gst)}</b></td><td /></tr>
            </tfoot>
          </table>
        </div>
        {editable && (
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => setLines((ls) => [...ls, { productId: null, description: "", qty: 1, unitCents: 0, kind: "product" }])}>Add line</button>
            <button className="btn sm" onClick={() => setLines((ls) => [...ls, { productId: null, description: "Freight", qty: 1, unitCents: 0, kind: "freight" }])}>Add freight</button>
          </div>
        )}
        <p className="small muted">No discounts on ink or cartridges, except a video reward ink voucher.</p>
      </Card>
      <div className="grid2" style={{ marginTop: 16 }}>
        <Card title="Notes on the quote">
          <Field label="Shows on the Xero quote">
            <textarea value={notes} disabled={!editable} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </Card>
        <Card title="Customer">
          {d.businessName && <p className="small"><b>{d.businessName}</b>{d.businessId && <> · <Link href={`/admin/customers/${d.businessId}`}>Open account</Link></>}</p>}
          <p className="small">PO: {d.poNumber ?? "—"} {d.poUrl && <a href={d.poUrl} target="_blank" rel="noreferrer">View PO</a>}</p>
          <p className="small">Accepted by: {d.acceptedByName ? `${d.acceptedByName}, ${d.acceptedPosition} on ${date(d.acceptedAt)}` : "—"}</p>
          {d.declineReason && <p className="small">Declined: {label(d.declineReason)} {d.declineNote ?? ""}</p>}
          {d.xeroQuoteNumber && <p className="small muted">Xero: {d.xeroQuoteNumber}</p>}
          {d.agentBusinessId && <p className="small muted">Agent-referred — the commission note is added automatically.</p>}
        </Card>
      </div>
    </>
  );
}
