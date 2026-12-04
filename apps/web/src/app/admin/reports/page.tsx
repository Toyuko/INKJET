"use client";
import { useAdmin } from "@/lib/admin";
import { label } from "@/lib/format";
import { Card, Head, Problem, Table } from "@/components/ui";

type Summary = { signups30d: number; quotes30d: number; accepted30d: number; declineReasons: { reason: string | null; n: number }[]; printersRegistered: number; consolePrinters: number; gateways: number };

export default function ReportsPage() {
  const q = useAdmin<Summary>("/reports/summary");
  const d = q.data;
  const rate = d && d.quotes30d ? Math.round((d.accepted30d / d.quotes30d) * 100) : null;
  return (
    <>
      <Head title="Reports" sub="Last 30 days unless it says otherwise." />
      <Problem error={q.error} />
      <div className="grid4">
        <div className="stat"><b>{d?.signups30d ?? "…"}</b><span>New businesses</span></div>
        <div className="stat"><b>{d?.quotes30d ?? "…"}</b><span>Quotes</span></div>
        <div className="stat"><b>{rate == null ? "—" : `${rate}%`}</b><span>Quotes accepted</span></div>
        <div className="stat"><b>{d?.printersRegistered ?? "…"}</b><span>Printers with active warranty (all time)</span></div>
        <div className="stat"><b>{d?.consolePrinters ?? "…"}</b><span>Printers in Printer Consoles</span></div>
        <div className="stat"><b>{d?.gateways ?? "…"}</b><span>Site Gateways online</span></div>
      </div>
      <div style={{ marginTop: 16 }}>
        <Card title="Why quotes were declined">
          <Table rows={d?.declineReasons} empty="No declines." cols={[{ key: "r", label: "Reason", render: (x) => label(x.reason ?? "not given") }, { key: "n", label: "Quotes", num: true, render: (x) => x.n }]} />
        </Card>
      </div>
    </>
  );
}
