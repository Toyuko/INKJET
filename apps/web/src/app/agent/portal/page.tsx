"use client";
/** Agent dashboard: leads, quotes referred, commission by status, referral link and news. Counts only for referred quotes — no customer prices. */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { aud, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function AgentDashboard() {
  const d = useQuery({ queryKey: ["agent-dashboard"], queryFn: () => api.agents.dashboard() });
  const data = d.data;
  const leadTotal = data?.summary.leadTotal ?? 0;

  return (
    <>
      <PortalHead title="Agent dashboard" sub={data?.profile ? <>Status <Pill value={data.profile.status} /> · tier {label(data.profile.tier)}</> : "Leads, commission and tools for your approved agent account."}>
        <Link className="btn primary" href="/agent/portal/leads">Add a lead</Link>
      </PortalHead>
      <Problem error={d.error} />
      {d.isLoading && <p className="muted">Loading…</p>}
      {data && (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="portal-stats">
            <Link className="stat" href="/agent/portal/leads"><b>{leadTotal}</b><span>Leads registered</span></Link>
            <div className="stat"><b>{data.summary.openQuotes}</b><span>Open quotes you referred</span></div>
            <div className="stat"><b>{data.summary.activeTrials}</b><span>Active trials</span></div>
            <Link className="stat" href="/agent/portal/earnings"><b>{aud(data.commission.filter((c) => c.status === "payable" || c.status === "approved").reduce((s, c) => s + c.total, 0))}</b><span>Commission payable (before payouts)</span></Link>
          </div>

          <div className="grid2">
            <Card title="Leads by status" right={<Link className="btn sm" href="/agent/portal/leads">Manage</Link>}>
              <Table
                rows={data.leads}
                empty="No leads yet. Register your first lead."
                cols={[
                  { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
                  { key: "n", label: "Leads", num: true, render: (r) => r.n },
                ]}
              />
            </Card>
            <Card title="Commission by status" right={<Link className="btn sm" href="/agent/portal/commissions">Details</Link>}>
              <Table
                rows={data.commission}
                empty="No commission yet. It starts when a referred customer pays for a printer or machine."
                cols={[
                  { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
                  { key: "t", label: "Amount", num: true, render: (r) => aud(r.total) },
                ]}
              />
            </Card>
          </div>

          {data.link && (
            <Card title="Your referral link">
              <div className="portal-code mono">{data.link.url}</div>
              <p className="small muted" style={{ marginBottom: 0 }}>{data.link.clicks} clicks · {data.link.signups} signups</p>
            </Card>
          )}

          <Card title="Agent news" right={<Link className="btn sm" href="/agent/portal/news">All news</Link>}>
            {data.news.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No news yet.</p>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
                {data.news.map((n) => <li key={n.id}><b>{n.title}</b></li>)}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
