"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { ago, date, label } from "@/lib/format";
import { Card, Field, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Approvals = { businesses: any[]; agents: any[]; registrations: any[]; trials: any[]; leads: any[]; videos: any[]; tradeIns: any[] };
const TABS = [
  ["businesses", "Businesses"],
  ["registrations", "Printer registrations"],
  ["agents", "Agents"],
  ["leads", "Agent leads"],
  ["trials", "Trials & loans"],
  ["tradeIns", "Trade-ins"],
] as const;
type Tab = (typeof TABS)[number][0];
const METHODS = ["terms", "card", "becs", "xero_link"] as const;

function isTab(v: string | null): v is Tab {
  return !!v && TABS.some(([k]) => k === v);
}

function ApprovalsBody() {
  const q = useAdmin<Approvals>("/approvals");
  const pricing = useAdmin<{ groups: any[] }>("/pricing");
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<Tab>("businesses");
  const [approveId, setApproveId] = useState<string | null>(null);
  const [approveForm, setApproveForm] = useState<{ priceGroupId: string; paymentMethodsAllowed: string[]; creditTerms: string; note: string }>({
    priceGroupId: "",
    paymentMethodsAllowed: ["terms", "card", "becs", "xero_link"],
    creditTerms: "",
    note: "",
  });
  const [flash, setFlash] = useState<string | null>(null);

  const totals = useMemo(() => {
    if (!q.data) return null;
    return Object.fromEntries(TABS.map(([k]) => [k, q.data[k]?.length ?? 0])) as Record<Tab, number>;
  }, [q.data]);
  const inboxTotal = totals ? Object.values(totals).reduce((s, n) => s + n, 0) : null;

  useEffect(() => {
    const fromUrl = search.get("tab");
    if (isTab(fromUrl)) {
      setTab(fromUrl);
      return;
    }
    if (!q.data) return;
    const first = TABS.find(([k]) => (q.data[k]?.length ?? 0) > 0)?.[0];
    if (first) setTab(first);
  }, [q.data, search]);

  const selectTab = (k: Tab) => {
    setTab(k);
    setApproveId(null);
    setFlash(null);
    router.replace(`${pathname}?tab=${k}`);
  };

  const act = useAdminAction(async ({ path, body, ok }: { path: string; body: unknown; ok?: string }) => {
    await admin.post(path, body);
    return ok ?? "Done.";
  });
  const go = (path: string, body: unknown, ok?: string) => {
    setFlash(null);
    act.mutate({ path, body, ok }, { onSuccess: (msg) => setFlash(typeof msg === "string" ? msg : "Done.") });
  };

  const busy = act.isPending;

  return (
    <>
      <Head
        title="Approvals"
        sub={
          inboxTotal == null
            ? "New businesses, printer registrations, agents, leads, trials and trade-ins."
            : inboxTotal === 0
              ? "Inbox clear — nothing waiting."
              : `${inboxTotal} item${inboxTotal === 1 ? "" : "s"} waiting across all queues.`
        }
      />
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => selectTab(k)} disabled={busy}>
            {l} {totals ? `(${totals[k]})` : ""}
          </button>
        ))}
      </div>
      {(q.data?.videos?.length ?? 0) > 0 && (
        <div className="note" style={{ marginBottom: 12 }}>
          {q.data!.videos.length} video{q.data!.videos.length === 1 ? "" : "s"} waiting for review —{" "}
          <Link href="/admin/videos">open Videos</Link>.
        </div>
      )}
      <Problem error={q.error ?? act.error} />
      {flash && <div className="note" style={{ marginBottom: 12 }}>{flash}</div>}
      <Card>
        {tab === "businesses" && (
          <>
            {approveId && (
              <div className="warn" style={{ marginBottom: 14 }}>
                <b>Approve business</b>
                <div className="grid2" style={{ marginTop: 10 }}>
                  {pricing.data && (
                    <Field label="Price group">
                      <select value={approveForm.priceGroupId} onChange={(e) => setApproveForm({ ...approveForm, priceGroupId: e.target.value })}>
                        <option value="">Standard (RRP)</option>
                        {pricing.data.groups.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <Field label="Credit terms">
                    <input value={approveForm.creditTerms} onChange={(e) => setApproveForm({ ...approveForm, creditTerms: e.target.value })} placeholder="e.g. 14 days EOM" />
                  </Field>
                </div>
                <div className="field" style={{ fontSize: 13, color: "var(--grey)", marginTop: 8 }}>
                  Can pay by
                  <div className="row">
                    {METHODS.map((m) => (
                      <label key={m} className="check">
                        <input
                          type="checkbox"
                          checked={approveForm.paymentMethodsAllowed.includes(m)}
                          onChange={(e) =>
                            setApproveForm({
                              ...approveForm,
                              paymentMethodsAllowed: e.target.checked
                                ? [...approveForm.paymentMethodsAllowed, m]
                                : approveForm.paymentMethodsAllowed.filter((x) => x !== m),
                            })
                          }
                        />
                        {label(m)}
                      </label>
                    ))}
                  </div>
                </div>
                <Field label="Note (optional, staff only)">
                  <textarea value={approveForm.note} onChange={(e) => setApproveForm({ ...approveForm, note: e.target.value })} />
                </Field>
                <div className="row" style={{ marginTop: 10 }}>
                  <button
                    className="btn primary sm"
                    disabled={busy || approveForm.paymentMethodsAllowed.length === 0}
                    onClick={() => {
                      go(
                        `/approvals/business/${approveId}`,
                        {
                          decision: "approve",
                          priceGroupId: approveForm.priceGroupId || undefined,
                          paymentMethodsAllowed: approveForm.paymentMethodsAllowed,
                          creditTerms: approveForm.creditTerms || undefined,
                          note: approveForm.note || undefined,
                        },
                        "Business approved — customer notified and Xero contact sync queued.",
                      );
                      setApproveId(null);
                    }}
                  >
                    Confirm approve
                  </button>
                  <button className="btn sm" disabled={busy} onClick={() => setApproveId(null)}>Cancel</button>
                </div>
              </div>
            )}
            <Table
              rows={q.data?.businesses}
              empty="No businesses waiting."
              cols={[
                {
                  key: "n",
                  label: "Business",
                  render: (b) => (
                    <>
                      <Link href={`/admin/customers/${b.id}`}><b>{b.name}</b></Link>
                      <div className="small muted">ABN {b.abn ?? "—"} · {label(b.entityType)}</div>
                    </>
                  ),
                },
                { key: "t", label: "Type", render: (b) => label(b.type) },
                { key: "i", label: "Industry / state", render: (b) => [b.industry, b.state].filter(Boolean).join(" · ") || "—" },
                { key: "d", label: "Applied", render: (b) => <>{date(b.createdAt)}<div className="small muted">{ago(b.createdAt)}</div></> },
                {
                  key: "x",
                  label: "",
                  render: (b) => (
                    <div className="row" onClick={(e) => e.stopPropagation()}>
                      <button
                        className="btn primary sm"
                        disabled={busy}
                        onClick={() => {
                          setApproveId(b.id);
                          setApproveForm({ priceGroupId: b.priceGroupId ?? "", paymentMethodsAllowed: b.paymentMethodsAllowed?.length ? b.paymentMethodsAllowed : ["terms", "card", "becs", "xero_link"], creditTerms: b.creditTerms ?? "", note: "" });
                        }}
                      >
                        Approve…
                      </button>
                      <button className="btn sm danger" disabled={busy} onClick={() => confirm(`Decline ${b.name}?`) && go(`/approvals/business/${b.id}`, { decision: "decline" }, "Business declined.")}>Decline</button>
                    </div>
                  ),
                },
              ]}
            />
          </>
        )}
        {tab === "registrations" && (
          <>
            <div className="note small" style={{ marginBottom: 12 }}>
              Check the serial typed in against the label photo. SPH and NexGen (X1, X1 Lite, A1): 7 years. Older ANSER printers out of warranty (U2 series etc.): 12 months from today, once per
              printer — check the test print shows it working.
            </div>
            <Table
              rows={q.data?.registrations}
              empty="No registrations waiting."
              cols={[
                { key: "p", label: "Printer", render: (x) => <><b>{x.e.model}</b><div className="small mono">Typed: {x.r.serialEntered ?? x.e.serial}</div>{x.r.serialEntered && x.r.serialEntered.replace(/[\s-]/g, "").toUpperCase() !== String(x.e.serial).replace(/[\s-]/g, "").toUpperCase() && <div className="small mono muted">Our record: {x.e.serial}</div>}</> },
                { key: "b", label: "Business", render: (x) => <>{x.biz ?? "—"}{x.e.invoiceNo && <div className="small muted">Invoice {x.e.invoiceNo}</div>}</> },
                {
                  key: "ph",
                  label: "Photos",
                  render: (x) => (
                    <div className="row">
                      {x.serialPhotoUrl ? <a className="btn sm" href={x.serialPhotoUrl} target="_blank" rel="noreferrer">Serial label</a> : <span className="pill red">No serial photo</span>}
                      {x.testPrintPhotoUrl && <a className="btn sm" href={x.testPrintPhotoUrl} target="_blank" rel="noreferrer">Test print</a>}
                      {(x.photoUrls ?? []).map((u: string, i: number) => <a key={u} className="btn sm" href={u} target="_blank" rel="noreferrer">Photo {i + 1}</a>)}
                    </div>
                  ),
                },
                {
                  key: "k",
                  label: "Warranty",
                  render: (x) =>
                    x.r.kind === "app_extension" ? (
                      <><span className="pill amber">12-month extension</span><div className="small muted">{x.r.standardEndedOn ? `Original ended ${date(x.r.standardEndedOn)}` : "Original end date unknown"}</div></>
                    ) : x.r.kind === "standard" ? (
                      <><span className="pill green">{x.r.warrantyYears} years</span><div className="small muted">{date(x.r.startDate)} → {date(x.r.endDate)}</div></>
                    ) : (
                      <span className="pill red">{label(x.r.kind)}</span>
                    ),
                },
                { key: "d", label: "Registered", render: (x) => <>{date(x.r.registeredAt)}<div className="small muted">{ago(x.r.registeredAt)}</div></> },
                {
                  key: "x",
                  label: "",
                  render: (x) => (
                    <div className="row" onClick={(e) => e.stopPropagation()}>
                      {(x.r.kind === "standard" || x.r.kind === "needs_review") && (
                        <button
                          className="btn primary sm"
                          disabled={busy}
                          onClick={() => {
                            let years = x.r.warrantyYears || (["SPH", "X1", "X1_LITE", "A1"].includes(x.family) ? 7 : 0);
                            if (!years) years = Number(prompt("Standard warranty years for this printer?") ?? 0);
                            if (years) go(`/approvals/registration/${x.r.id}`, { decision: "approve", kind: "standard", warrantyYears: years }, "Registration approved.");
                          }}
                        >
                          Approve standard
                        </button>
                      )}
                      {x.r.kind !== "standard" && !x.e.appExtensionGivenAt && (
                        <button className={`btn sm ${x.r.kind === "app_extension" ? "primary" : ""}`} disabled={busy} onClick={() => confirm(`Add 12 months' warranty from today to ${x.e.model} ${x.e.serial}? This can only be given once per printer.`) && go(`/approvals/registration/${x.r.id}`, { decision: "approve", kind: "app_extension" }, "12-month extension approved.")}>
                          Approve +12 months
                        </button>
                      )}
                      <button className="btn sm danger" disabled={busy} onClick={() => { const reason = prompt("Reason (the customer sees this):", "The serial number in the photo doesn't match."); if (reason) go(`/approvals/registration/${x.r.id}`, { decision: "decline", declineReason: reason }, "Registration declined."); }}>Decline</button>
                    </div>
                  ),
                },
              ]}
            />
          </>
        )}
        {tab === "agents" && (
          <Table
            rows={q.data?.agents}
            empty="No agent applications."
            cols={[
              { key: "n", label: "Agent", render: (x) => <><Link href={`/admin/customers/${x.p.businessId}`}><b>{x.name}</b></Link><div className="small muted">ABN {x.abn ?? "—"}</div></> },
              { key: "t", label: "Asked for", render: (x) => label(x.p.tier) },
              { key: "a", label: "Agreement", render: (x) => (x.p.agreementAcceptedAt ? `Signed ${date(x.p.agreementAcceptedAt)}` : <span className="pill amber">not signed</span>) },
              { key: "x", label: "", render: (x) => <div className="row" onClick={(e) => e.stopPropagation()}><button className="btn primary sm" disabled={busy} onClick={() => go(`/approvals/agent/${x.p.businessId}`, { decision: "approve", tier: x.p.tier ?? "agent", commissionRate: 0.3 }, "Agent approved at 30%.")}>Approve at 30%</button><button className="btn sm danger" disabled={busy} onClick={() => go(`/approvals/agent/${x.p.businessId}`, { decision: "decline" }, "Agent declined.")}>Decline</button></div> },
            ]}
          />
        )}
        {tab === "leads" && (
          <Table
            rows={q.data?.leads}
            empty="No leads waiting."
            cols={[
              { key: "n", label: "Lead", render: (l) => <><b>{l.businessName}</b><div className="small muted">{l.contactName ?? ""} {l.notes ?? ""}</div></> },
              { key: "s", label: "Status", render: (l) => <Pill value={l.status} /> },
              { key: "d", label: "Logged", render: (l) => <>{date(l.createdAt)}<div className="small muted">{ago(l.createdAt)}</div></> },
              {
                key: "x",
                label: "",
                render: (l) => (
                  <div className="row" onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn primary sm"
                      disabled={busy}
                      onClick={() => {
                        const overrideReason = l.status === "conflict" ? prompt("This lead conflicts with another agent's. Written reason to accept:") ?? undefined : undefined;
                        if (l.status === "conflict" && !overrideReason) return;
                        go(`/approvals/lead/${l.id}`, { decision: "accept", overrideReason }, "Lead accepted.");
                      }}
                    >
                      Accept
                    </button>
                    <button className="btn sm danger" disabled={busy} onClick={() => go(`/approvals/lead/${l.id}`, { decision: "decline" }, "Lead declined.")}>Decline</button>
                  </div>
                ),
              },
            ]}
          />
        )}
        {tab === "trials" && (
          <Table
            rows={q.data?.trials}
            empty="No trial requests."
            cols={[
              { key: "b", label: "Business", render: (x) => <b>{x.biz}</b> },
              { key: "k", label: "Kind", render: (x) => label(x.tr.kind) },
              { key: "d", label: "Requested", render: (x) => <>{date(x.tr.createdAt)}<div className="small muted">{ago(x.tr.createdAt)}</div></> },
              { key: "x", label: "", render: (x) => <div className="row" onClick={(e) => e.stopPropagation()}><button className="btn primary sm" disabled={busy} onClick={() => go(`/approvals/trial/${x.tr.id}`, { status: "approved" }, "Trial approved.")}>Approve</button><button className="btn sm" disabled={busy} onClick={() => { const s = prompt("Unit serial being sent?"); if (s) go(`/approvals/trial/${x.tr.id}`, { status: "dispatched", unitSerial: s }, "Marked dispatched."); }}>Dispatched</button><button className="btn sm danger" disabled={busy} onClick={() => go(`/approvals/trial/${x.tr.id}`, { status: "declined" }, "Trial declined.")}>Decline</button></div> },
            ]}
          />
        )}
        {tab === "tradeIns" && (
          <Table
            rows={q.data?.tradeIns}
            empty="No trade-ins to value."
            cols={[
              { key: "b", label: "Business", render: (x) => <b>{x.biz}</b> },
              { key: "m", label: "Printer", render: (x) => `${x.ti.brand} ${x.ti.model ?? ""}` },
              { key: "c", label: "Condition", render: (x) => label(x.ti.condition) },
              { key: "d", label: "Submitted", render: (x) => ago(x.ti.createdAt) },
              { key: "x", label: "", render: (x) => <button className="btn primary sm" disabled={busy} onClick={(e) => { e.stopPropagation(); const v = prompt("Trade-in offer, $ ex GST"); if (v) go(`/approvals/trade-in/${x.ti.id}`, { offerCents: Math.round(Number(v) * 100) }, "Trade-in valued."); }}>Value it</button> },
            ]}
          />
        )}
      </Card>
    </>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense>
      <ApprovalsBody />
    </Suspense>
  );
}
