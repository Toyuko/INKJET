"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Field, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const METHODS = ["terms", "card", "becs", "xero_link"] as const;

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const c = useAdmin<any>(`/customers/${id}`);
  const pricing = useAdmin<{ groups: any[] }>("/pricing");
  const [form, setForm] = useState<any>(null);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (c.data) {
      const b = c.data.business;
      setForm({ accessLevel: b.accessLevel, priceGroupId: b.priceGroupId, creditTerms: b.creditTerms ?? "", paymentMethodsAllowed: b.paymentMethodsAllowed ?? ["terms"], cardLimitCents: b.cardLimitCents, adminNotes: b.adminNotes ?? "" });
    }
  }, [c.data]);
  const save = useAdminAction(() => admin.patch(`/customers/${id}`, form));
  const voucher = useAdminAction((b: unknown) => admin.post("/vouchers", b));
  const decide = useAdminAction(async ({ decision }: { decision: "approve" | "decline" }) => {
    await admin.post(`/approvals/business/${id}`, {
      decision,
      priceGroupId: form.priceGroupId || undefined,
      paymentMethodsAllowed: form.paymentMethodsAllowed,
      creditTerms: form.creditTerms || undefined,
      note: form.adminNotes || undefined,
    });
    return decision;
  });

  if (!c.data || !form) return <Problem error={c.error} />;
  const b = c.data.business;
  const awaiting = b.accessLevel === "awaiting_approval";
  return (
    <>
      <Head title={b.name} sub={<>ABN {b.abn ?? "—"} · {label(b.type)} · <Pill value={b.accessLevel} /></>}>
        <Link className="btn" href="/admin/customers">Back</Link>
        <Link className="btn" href="/admin/approvals?tab=businesses">Approvals inbox</Link>
      </Head>
      <Problem error={save.error ?? voucher.error ?? decide.error} />
      {flash && <div className="note" style={{ marginBottom: 12 }}>{flash}</div>}
      {awaiting && (
        <div className="warn" style={{ marginBottom: 14 }}>
          <b>This business is awaiting approval.</b>
          <p className="small" style={{ margin: "6px 0 10px" }}>
            Use Approve / Decline here so the customer is notified and Xero contact sync is queued. Applied {date(b.createdAt)} ({ago(b.createdAt)}).
          </p>
          <div className="row">
            <button
              className="btn primary sm"
              disabled={decide.isPending || form.paymentMethodsAllowed.length === 0}
              onClick={() =>
                decide.mutate(
                  { decision: "approve" },
                  {
                    onSuccess: () => {
                      setFlash("Business approved — customer notified and Xero sync queued.");
                      setForm({ ...form, accessLevel: "approved" });
                    },
                  },
                )
              }
            >
              {decide.isPending ? "Working…" : "Approve account"}
            </button>
            <button
              className="btn sm danger"
              disabled={decide.isPending}
              onClick={() =>
                confirm(`Decline ${b.name}?`) &&
                decide.mutate(
                  { decision: "decline" },
                  {
                    onSuccess: () => {
                      setFlash("Business declined.");
                      setForm({ ...form, accessLevel: "declined" });
                    },
                  },
                )
              }
            >
              Decline
            </button>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>Set price group, payment methods and credit terms below before approving — they are sent with the decision.</p>
        </div>
      )}
      <div className="grid2">
        <Card title="Account settings" right={<button className="btn primary sm" disabled={save.isPending || awaiting} onClick={() => save.mutate(undefined)}>{awaiting ? "Approve above first" : "Save"}</button>}>
          <div style={{ display: "grid", gap: 10 }}>
            <Field label="Access" hint={awaiting ? "Use Approve / Decline above so notifications and Xero sync run." : undefined}>
              <select value={form.accessLevel} disabled={awaiting} onChange={(e) => setForm({ ...form, accessLevel: e.target.value })}>
                {["awaiting_approval", "approved", "suspended", "declined"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            </Field>
            {pricing.data && (
              <Field label="Price group">
                <select value={form.priceGroupId ?? ""} onChange={(e) => setForm({ ...form, priceGroupId: e.target.value || null })}>
                  <option value="">Standard (RRP)</option>
                  {pricing.data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </Field>
            )}
            <Field label="Credit terms">
              <input value={form.creditTerms} onChange={(e) => setForm({ ...form, creditTerms: e.target.value })} placeholder="e.g. 14 days EOM" />
            </Field>
            <div className="field" style={{ fontSize: 13, color: "var(--grey)" }}>
              Can pay by
              <div className="row">
                {METHODS.map((m) => (
                  <label key={m} className="check">
                    <input type="checkbox" checked={form.paymentMethodsAllowed.includes(m)} onChange={(e) => setForm({ ...form, paymentMethodsAllowed: e.target.checked ? [...form.paymentMethodsAllowed, m] : form.paymentMethodsAllowed.filter((x: string) => x !== m) })} />
                    {label(m)}
                  </label>
                ))}
              </div>
            </div>
            <Field label="Card limit per order ($, blank = default)">
              <input type="number" value={form.cardLimitCents == null ? "" : form.cardLimitCents / 100} onChange={(e) => setForm({ ...form, cardLimitCents: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} />
            </Field>
            <Field label="Admin notes (never shown to the customer)">
              <textarea value={form.adminNotes} onChange={(e) => setForm({ ...form, adminNotes: e.target.value })} />
            </Field>
          </div>
        </Card>
        <div>
          <Card title="People">
            <Table rows={c.data.members} cols={[{ key: "n", label: "Name", render: (m: any) => <><b>{m.name}</b><div className="small muted">{m.email}</div></> }, { key: "r", label: "Role", render: (m: any) => label(m.m.role) }]} />
          </Card>
          <Card title="Issue a voucher">
            <div className="row">
              <button className="btn sm" onClick={() => confirm("Issue 20% off the next ink order (video reward)?") && voucher.mutate({ businessId: id, type: "video_ink", percent: 0.2, months: 3, reason: "Video reward — high quality" })}>Video: 20% next ink order</button>
              <button className="btn sm" onClick={() => confirm("Issue 30% off one cartridge?") && voucher.mutate({ businessId: id, type: "video_cartridge", percent: 0.3, months: 3, reason: "Video reward — one cartridge" })}>Video: 30% one cartridge</button>
              <button className="btn sm" onClick={() => confirm("Issue 25% off a printer?") && voucher.mutate({ businessId: id, type: "video_printer", percent: 0.25, months: 6, reason: "Video reward — printer" })}>Video: 25% printer</button>
            </div>
            <p className="small muted">One reward per video. Ink 15% (20% for a high-quality video) off the next order, or 30% off one cartridge, or 25% off a printer.</p>
            {voucher.isSuccess && <div className="note">Voucher issued.</div>}
          </Card>
        </div>
      </div>
      <div className="grid2" style={{ marginTop: 16 }}>
        <Card title="Equipment">
          <Table rows={c.data.equipment} empty="No printers registered." cols={[{ key: "m", label: "Printer", render: (e: any) => <><b>{e.model}</b><div className="small mono muted">{e.serial}</div></> }, { key: "s", label: "Status", render: (e: any) => <Pill value={e.status} /> }, { key: "w", label: "Warranty to", render: (e: any) => date(e.warrantyEndsOn) }]} />
        </Card>
        <Card title="Quotes">
          <Table rows={c.data.quotes} empty="No quotes." cols={[{ key: "n", label: "Request", render: (q: any) => <Link href={`/admin/quotes/${q.id}`}>{q.requestNo}</Link> }, { key: "s", label: "Status", render: (q: any) => <Pill value={q.status} /> }, { key: "t", label: "Total", num: true, render: (q: any) => aud(q.totalCents) }]} />
        </Card>
      </div>
      <Card title="Printer Console">
        {typeof c.data.console === "string" ? (
          <p className="muted">{c.data.console}. Ask the customer to turn on &quot;Share printer status with INKJETPRINT&quot; in the app if you need it for support.</p>
        ) : (
          <Table rows={c.data.console} empty="No printers in their console." cols={[{ key: "n", label: "Printer", render: (p: any) => <><b>{p.name}</b><div className="small mono muted">{p.mac}</div></> }, { key: "s", label: "Status", render: (p: any) => <Pill value={p.lastStatus} /> }, { key: "t", label: "Last checked", render: (p: any) => ago(p.lastCheckedAt) }]} />
        )}
      </Card>
    </>
  );
}
