"use client";
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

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

export default function ApprovalsPage() {
  const q = useAdmin<Approvals>("/approvals");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("businesses");
  const act = useAdminAction(({ path, body }: { path: string; body: unknown }) => admin.post(path, body));
  const go = (path: string, body: unknown) => act.mutate({ path, body });

  return (
    <>
      <Head title="Approvals" sub="New businesses, printer registrations, agents, leads, trials and trade-ins." />
      <div className="tabs">
        {TABS.map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {l} {q.data ? `(${q.data[k].length})` : ""}
          </button>
        ))}
      </div>
      <Problem error={q.error ?? act.error} />
      <Card>
        {tab === "businesses" && (
          <Table
            rows={q.data?.businesses}
            empty="No businesses waiting."
            cols={[
              { key: "n", label: "Business", render: (b) => <><b>{b.name}</b><div className="small muted">ABN {b.abn ?? "—"} · {label(b.entityType)}</div></> },
              { key: "t", label: "Type", render: (b) => label(b.type) },
              { key: "i", label: "Industry / state", render: (b) => [b.industry, b.state].filter(Boolean).join(" · ") || "—" },
              { key: "d", label: "Applied", render: (b) => date(b.createdAt) },
              { key: "x", label: "", render: (b) => <div className="row"><button className="btn primary sm" onClick={() => go(`/approvals/business/${b.id}`, { decision: "approve", paymentMethodsAllowed: ["terms", "card", "becs", "xero_link"] })}>Approve</button><button className="btn sm danger" onClick={() => confirm(`Decline ${b.name}?`) && go(`/approvals/business/${b.id}`, { decision: "decline" })}>Decline</button></div> },
            ]}
          />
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
                { key: "d", label: "Registered", render: (x) => date(x.r.registeredAt) },
                {
                  key: "x",
                  label: "",
                  render: (x) => (
                    <div className="row">
                      {(x.r.kind === "standard" || x.r.kind === "needs_review") && (
                        <button
                          className="btn primary sm"
                          onClick={() => {
                            let years = x.r.warrantyYears || (["SPH", "X1", "X1_LITE", "A1"].includes(x.family) ? 7 : 0);
                            if (!years) years = Number(prompt("Standard warranty years for this printer?") ?? 0);
                            if (years) go(`/approvals/registration/${x.r.id}`, { decision: "approve", kind: "standard", warrantyYears: years });
                          }}
                        >
                          Approve standard
                        </button>
                      )}
                      {x.r.kind !== "standard" && !x.e.appExtensionGivenAt && (
                        <button className={`btn sm ${x.r.kind === "app_extension" ? "primary" : ""}`} onClick={() => confirm(`Add 12 months' warranty from today to ${x.e.model} ${x.e.serial}? This can only be given once per printer.`) && go(`/approvals/registration/${x.r.id}`, { decision: "approve", kind: "app_extension" })}>
                          Approve +12 months
                        </button>
                      )}
                      <button className="btn sm danger" onClick={() => { const reason = prompt("Reason (the customer sees this):", "The serial number in the photo doesn't match."); if (reason) go(`/approvals/registration/${x.r.id}`, { decision: "decline", declineReason: reason }); }}>Decline</button>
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
              { key: "n", label: "Agent", render: (x) => <><b>{x.name}</b><div className="small muted">ABN {x.abn ?? "—"}</div></> },
              { key: "t", label: "Asked for", render: (x) => label(x.p.tier) },
              { key: "a", label: "Agreement", render: (x) => (x.p.agreementAcceptedAt ? `Signed ${date(x.p.agreementAcceptedAt)}` : <span className="pill amber">not signed</span>) },
              { key: "x", label: "", render: (x) => <div className="row"><button className="btn primary sm" onClick={() => go(`/approvals/agent/${x.p.businessId}`, { decision: "approve", tier: x.p.tier ?? "agent", commissionRate: 0.3 })}>Approve at 30%</button><button className="btn sm danger" onClick={() => go(`/approvals/agent/${x.p.businessId}`, { decision: "decline" })}>Decline</button></div> },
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
              { key: "d", label: "Logged", render: (l) => date(l.createdAt) },
              {
                key: "x",
                label: "",
                render: (l) => (
                  <div className="row">
                    <button
                      className="btn primary sm"
                      onClick={() => {
                        const overrideReason = l.status === "conflict" ? prompt("This lead conflicts with another agent's. Written reason to accept:") ?? undefined : undefined;
                        if (l.status === "conflict" && !overrideReason) return;
                        go(`/approvals/lead/${l.id}`, { decision: "accept", overrideReason });
                      }}
                    >
                      Accept
                    </button>
                    <button className="btn sm danger" onClick={() => go(`/approvals/lead/${l.id}`, { decision: "decline" })}>Decline</button>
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
              { key: "d", label: "Requested", render: (x) => date(x.tr.createdAt) },
              { key: "x", label: "", render: (x) => <div className="row"><button className="btn primary sm" onClick={() => go(`/approvals/trial/${x.tr.id}`, { status: "approved" })}>Approve</button><button className="btn sm" onClick={() => { const s = prompt("Unit serial being sent?"); if (s) go(`/approvals/trial/${x.tr.id}`, { status: "dispatched", unitSerial: s }); }}>Dispatched</button><button className="btn sm danger" onClick={() => go(`/approvals/trial/${x.tr.id}`, { status: "declined" })}>Decline</button></div> },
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
              { key: "x", label: "", render: (x) => <button className="btn primary sm" onClick={() => { const v = prompt("Trade-in offer, $ ex GST"); if (v) go(`/approvals/trade-in/${x.ti.id}`, { offerCents: Math.round(Number(v) * 100) }); }}>Value it</button> },
            ]}
          />
        )}
      </Card>
    </>
  );
}
