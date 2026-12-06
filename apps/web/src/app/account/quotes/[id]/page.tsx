"use client";
/** One quote: line items (money only when permitted), PDF, and accept / decline while the quote is still open. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QuoteLine } from "@ijp/shared";
import { ApiError, api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { uploadFile } from "@/lib/upload";
import { aud, date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

type QuoteDetail = {
  id: string;
  requestNo: string;
  xeroQuoteNumber: string | null;
  status: string;
  route: string;
  source: string;
  lines: QuoteLine[] | null;
  subtotalCents: number | null;
  gstCents: number | null;
  totalCents: number | null;
  requestedItems: { productId: string; qty: number }[];
  notes: string | null;
  expiresAt: string | null;
  createdAt: string;
  acceptedAt: string | null;
  acceptedByName: string | null;
  acceptedPosition: string | null;
  poNumber: string | null;
  poFileKey: string | null;
  declineReason: string | null;
  declineNote: string | null;
  pdfUrl: string | null;
};

const PAY: { value: "card" | "becs" | "xero_link" | "terms"; label: string; hint: string }[] = [
  { value: "card", label: "Saved card", hint: "Charges the card you pick. Card payments have a per-order limit." },
  { value: "becs", label: "BECS direct debit", hint: "Charges the saved bank account you pick." },
  { value: "xero_link", label: "Invoice link (Xero)", hint: "We email a Xero invoice link. Nothing is charged now." },
  { value: "terms", label: "Account terms", hint: "Only if your account has terms approved." },
];

const DECLINE: { value: "price" | "timing" | "product" | "elsewhere" | "other"; label: string }[] = [
  { value: "price", label: "Price" },
  { value: "timing", label: "Timing" },
  { value: "product", label: "Not the right product" },
  { value: "elsewhere", label: "Buying elsewhere" },
  { value: "other", label: "Other" },
];

export default function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, ready, canSeeMoney, allow } = useMe(`/account/quotes/${id}`);
  const quote = useQuery({ queryKey: ["quote", id], queryFn: () => api.quotes.get(id) as Promise<QuoteDetail>, enabled: ready });
  const methods = useQuery({ queryKey: ["payment-methods"], queryFn: () => api.payments.list(), enabled: ready && allow("accept_and_pay") });

  const q = quote.data;
  const open = q?.status === "sent" || q?.status === "viewed";
  const expired = Boolean(q?.expiresAt && new Date(q.expiresAt) < new Date());
  const mayAccept = allow("accept_and_pay");

  // ---- accept form ----
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [poFileKey, setPoFileKey] = useState<string | null>(null);
  const [poFileName, setPoFileName] = useState("");
  const [poAmount, setPoAmount] = useState("");
  const [pay, setPay] = useState<(typeof PAY)[number]["value"]>("xero_link");
  const [methodId, setMethodId] = useState("");
  const [ackMismatch, setAckMismatch] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<unknown>(null);
  const [result, setResult] = useState<{ orderId?: string } | null>(null);

  useEffect(() => {
    if (me?.user.name) setName((n) => n || me.user.name);
  }, [me?.user.name]);

  const wantedType = pay === "becs" ? "au_becs_debit" : "card";
  const savedMethods = (methods.data ?? []).filter((m) => m.type === wantedType);

  const accept = useMutation({
    mutationFn: () => {
      const poCents = poAmount.trim() ? Math.round(Number(poAmount) * 100) : undefined;
      return api.quotes.accept(id, {
        name: name.trim(),
        position: position.trim(),
        poNumber: poNumber.trim() || undefined,
        poFileKey: poFileKey ?? undefined,
        poAmountCents: poCents,
        acknowledgePoMismatch: ackMismatch || undefined,
        pay,
        paymentMethodId: pay === "card" || pay === "becs" ? methodId || undefined : undefined,
      });
    },
    onSuccess: (r) => {
      setFormError(null);
      setResult({ orderId: r.orderId });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["quote", id] });
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      void qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => setFormError(e),
  });

  const mismatch = accept.error instanceof ApiError && accept.error.code === "po_total_mismatch";

  function submitAccept(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) return setFormError(new Error("Enter your full name."));
    if (position.trim().length < 2) return setFormError(new Error("Enter your position in the business."));
    if (poAmount.trim() && !(Number(poAmount) >= 0)) return setFormError(new Error("PO total must be a number."));
    if ((pay === "card" || pay === "becs") && !methodId) return setFormError(new Error("Choose a saved card or bank account. Add one in the INKJETPRINT app, or pay by invoice link."));
    accept.mutate();
  }

  async function onPoFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      setPoFileKey(await uploadFile("po", file));
      setPoFileName(file.name);
    } catch (err) {
      setFormError(err);
    } finally {
      setUploading(false);
    }
  }

  // ---- decline ----
  const [showDecline, setShowDecline] = useState(false);
  const [reason, setReason] = useState<(typeof DECLINE)[number]["value"]>("price");
  const [note, setNote] = useState("");
  const decline = useMutation({
    mutationFn: () => api.quotes.decline(id, reason, note.trim() || undefined),
    onSuccess: () => {
      setShowDecline(false);
      void qc.invalidateQueries({ queryKey: ["quote", id] });
      void qc.invalidateQueries({ queryKey: ["quotes"] });
    },
  });

  const rerequest = useMutation({
    mutationFn: () => api.quotes.rerequest(id) as Promise<{ id: string }>,
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["quotes"] });
      router.push(`/account/quotes/${r.id}`);
    },
  });

  const lineTotal = (l: QuoteLine) => (l.amountCents ?? l.unitCents * l.qty);

  return (
    <div style={{ maxWidth: 860 }}>
      <PortalHead
        title={q ? q.requestNo : "Quote"}
        back={{ href: "/account/quotes", label: "Quotes" }}
        sub={q ? <>{q.xeroQuoteNumber ? `${q.xeroQuoteNumber} · ` : ""}requested {date(q.createdAt)}{q.expiresAt ? ` · ${expired ? "expired" : "expires"} ${date(q.expiresAt)}` : ""}</> : undefined}
      >
        {q && <Pill value={q.status} />}
      </PortalHead>
      <Problem error={quote.error} />
      {!q ? (
        quote.isError ? null : <p className="muted">{ready ? "Loading…" : "Quotes are available once your business account is approved."}</p>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {result && (
            <div className="note">
              <b>Quote accepted.</b> Your order has been created. We haven&apos;t confirmed any payment yet — the order page shows its payment status.
              {result.orderId && <> <Link href={`/account/orders/${result.orderId}`}>View order</Link></>}
            </div>
          )}

          <Card
            title="Items"
            right={q.pdfUrl ? <a className="btn sm" href={q.pdfUrl} target="_blank" rel="noopener noreferrer">Open quote PDF</a> : undefined}
          >
            {!canSeeMoney || !q.lines ? (
              <>
                <p className="muted" style={{ marginTop: 0 }}>Pricing is only shown to owners, purchasers and members with price permission.</p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {q.requestedItems.map((i, n) => <li key={`${i.productId}-${n}`}>{i.qty} × item</li>)}
                </ul>
              </>
            ) : (
              <>
                <Table
                  rows={q.lines}
                  empty="Pricing hasn't been added yet. We'll notify you when the quote is ready."
                  cols={[
                    { key: "d", label: "Description", render: (l) => l.description },
                    { key: "q", label: "Qty", num: true, render: (l) => l.qty },
                    { key: "u", label: "Unit", num: true, render: (l) => aud(l.unitCents) },
                    { key: "a", label: "Amount", num: true, render: (l) => aud(lineTotal(l)) },
                  ]}
                />
                {q.totalCents != null && (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    {q.subtotalCents != null && <div className="small muted">Subtotal {aud(q.subtotalCents)}</div>}
                    {q.gstCents != null && <div className="small muted">GST {aud(q.gstCents)}</div>}
                    <div><b>Total inc GST {aud(q.totalCents)}</b></div>
                  </div>
                )}
              </>
            )}
            {q.notes && <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>Notes: {q.notes}</p>}
          </Card>

          {(q.status === "requested" || q.status === "draft") && (
            <div className="note">We&apos;re preparing this quote. You&apos;ll be notified when it&apos;s ready to accept.</div>
          )}

          {open && !expired && !mayAccept && (
            <div className="warn">Accepting a quote needs an owner, or a purchaser with payment permission. Ask your account owner to accept this quote.</div>
          )}

          {open && expired && (
            <Card title="This quote has expired">
              <p style={{ marginTop: 0 }}>Request fresh pricing to continue.</p>
              <button className="btn primary" disabled={rerequest.isPending} onClick={() => rerequest.mutate()}>{rerequest.isPending ? "Requesting…" : "Re-request pricing"}</button>
              <Problem error={rerequest.error} />
            </Card>
          )}

          {open && !expired && mayAccept && !result && (
            <Card title="Accept this quote">
              <form className="portal-form" onSubmit={submitAccept}>
                <Field label="Your full name">
                  <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
                </Field>
                <Field label="Position in the business">
                  <input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="e.g. Purchasing manager" required />
                </Field>
                <Field label="PO number" hint="Optional — add your purchase order number and/or upload the PO.">
                  <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} />
                </Field>
                <Field label="PO file" hint={poFileName ? `Uploaded: ${poFileName}` : "PDF or image, up to 25 MB."}>
                  <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(e) => void onPoFile(e.target.files?.[0])} />
                </Field>
                <Field label="PO total inc GST (AUD)" hint="Optional. If it differs from the quote total we'll ask you to confirm.">
                  <input inputMode="decimal" value={poAmount} onChange={(e) => setPoAmount(e.target.value)} placeholder="e.g. 1250.00" />
                </Field>
                <Field label="How will you pay?" hint={PAY.find((p) => p.value === pay)?.hint}>
                  <select value={pay} onChange={(e) => { setPay(e.target.value as typeof pay); setMethodId(""); }}>
                    {PAY.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </Field>
                {(pay === "card" || pay === "becs") && (
                  <Field
                    label={pay === "card" ? "Saved card" : "Saved bank account"}
                    hint={savedMethods.length || methods.isLoading ? undefined : "None saved. Add one in the INKJETPRINT app, or choose the invoice link."}
                  >
                    <select value={methodId} onChange={(e) => setMethodId(e.target.value)}>
                      <option value="">Choose…</option>
                      {savedMethods.map((m) => (
                        <option key={m.id} value={m.id}>{label(m.brand ?? m.type)} •••• {m.last4 ?? "----"}{m.expMonth ? ` · exp ${m.expMonth}/${m.expYear}` : ""}</option>
                      ))}
                    </select>
                  </Field>
                )}
                {mismatch && (
                  <label className="check warn">
                    <input type="checkbox" checked={ackMismatch} onChange={(e) => setAckMismatch(e.target.checked)} />
                    I&apos;ve checked — the PO total differs from the quote total and I want to continue.
                  </label>
                )}
                <Problem error={formError} />
                <div className="row">
                  <button className="btn primary" disabled={accept.isPending || uploading || (mismatch && !ackMismatch)}>
                    {accept.isPending ? "Accepting…" : uploading ? "Uploading PO…" : "Accept quote"}
                  </button>
                  <button type="button" className="btn" onClick={() => setShowDecline((v) => !v)}>Decline</button>
                </div>
                <p className="small muted" style={{ margin: 0 }}>Accepting creates your order. Payment is only taken or invoiced as you choose above — the order page shows the real payment status.</p>
              </form>
            </Card>
          )}

          {open && !expired && !mayAccept && (
            <div><button className="btn" disabled>Decline (owner or paying purchaser only)</button></div>
          )}

          {showDecline && open && (
            <Card title="Decline this quote">
              <div className="portal-form">
                <Field label="Reason">
                  <select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)}>
                    {DECLINE.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                </Field>
                <Field label="Anything we should know? (optional)">
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <Problem error={decline.error} />
                <div className="row">
                  <button className="btn danger" disabled={decline.isPending} onClick={() => decline.mutate()}>{decline.isPending ? "Declining…" : "Confirm decline"}</button>
                  <button className="btn" onClick={() => setShowDecline(false)}>Cancel</button>
                </div>
              </div>
            </Card>
          )}

          {(q.acceptedAt || q.status === "accepted" || q.status === "invoiced" || q.status === "paid") && (
            <Card title="Acceptance">
              <p style={{ margin: 0 }}>
                {q.acceptedByName ? <>Accepted by <b>{q.acceptedByName}</b>{q.acceptedPosition ? `, ${q.acceptedPosition}` : ""}</> : "Accepted"}
                {q.acceptedAt ? ` on ${date(q.acceptedAt)}` : ""}.
              </p>
              {q.poNumber && <p className="small muted" style={{ marginBottom: 0 }}>PO number {q.poNumber}</p>}
              {q.poFileKey && <p className="small muted" style={{ marginBottom: 0 }}>PO file uploaded.</p>}
            </Card>
          )}

          {q.status === "declined" && (
            <Card title="Declined">
              <p style={{ margin: 0 }}>Reason: {label(q.declineReason)}{q.declineNote ? ` — ${q.declineNote}` : ""}</p>
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn" disabled={rerequest.isPending} onClick={() => rerequest.mutate()}>Re-request pricing</button>
              </div>
              <Problem error={rerequest.error} />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
