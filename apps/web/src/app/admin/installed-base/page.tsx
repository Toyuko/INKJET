"use client";
/** Every ANSER printer we know about — the old printers in service picture the 12-month extension builds (decision 50). */
import { useAdmin } from "@/lib/admin";
import { date } from "@/lib/format";
import { Card, Head, Problem, Table } from "@/components/ui";

type Model = { model: string; family: string; total: number; registered: number; inWarranty: number; outOfWarranty: number; onExtension: number; unclaimed: number; avgAgeYears: number | null; firmware: Record<string, number> };
type IB = { models: Model[]; extensionsEndingSoon: { id: string; business: string | null; model: string; serial: string; endsOn: string }[] };

export default function InstalledBasePage() {
  const q = useAdmin<IB>("/installed-base");
  const sum = (k: keyof Model) => (q.data?.models ?? []).reduce((s, m) => s + (Number(m[k]) || 0), 0);
  return (
    <>
      <Head title="Installed base" sub="Printers in service by model. Out-of-warranty printers registered in the app get 12 months extra — and give us their age, site and firmware." />
      <Problem error={q.error} />
      <div className="grid4" style={{ marginBottom: 16 }}>
        <div className="stat"><b>{q.data ? sum("total") : "…"}</b><span>Printers we know about</span></div>
        <div className="stat"><b>{q.data ? sum("registered") : "…"}</b><span>Registered in the app</span></div>
        <div className="stat"><b>{q.data ? sum("onExtension") : "…"}</b><span>On the 12-month extension</span></div>
        <div className="stat"><b>{q.data ? sum("unclaimed") : "…"}</b><span>Pre-loaded, not claimed yet</span></div>
      </div>
      <Card title="By model">
        <Table
          rows={q.data?.models}
          cols={[
            { key: "m", label: "Model", render: (m) => <><b>{m.model}</b><div className="small muted">{m.family === "nexgen" ? "SPH / NexGen" : m.family === "legacy" ? "Older ANSER" : "Other"}</div></> },
            { key: "t", label: "Total", num: true, render: (m) => m.total },
            { key: "r", label: "Registered", num: true, render: (m) => m.registered },
            { key: "w", label: "In warranty", num: true, render: (m) => m.inWarranty },
            { key: "o", label: "Out of warranty", num: true, render: (m) => m.outOfWarranty },
            { key: "e", label: "On extension", num: true, render: (m) => m.onExtension },
            { key: "u", label: "Unclaimed", num: true, render: (m) => m.unclaimed },
            { key: "a", label: "Avg age (yrs)", num: true, render: (m) => m.avgAgeYears ?? "—" },
            { key: "f", label: "Firmware seen", render: (m) => <span className="small">{Object.entries(m.firmware).map(([v, n]) => `${v} (${n})`).join(", ") || "—"}</span> },
          ]}
        />
      </Card>
      <Card title="Extensions ending in the next 90 days — offer a trade-in">
        <Table rows={q.data?.extensionsEndingSoon} empty="None in the next 90 days." cols={[
          { key: "b", label: "Business", render: (x) => x.business ?? "—" },
          { key: "m", label: "Printer", render: (x) => <><b>{x.model}</b><div className="small mono muted">{x.serial}</div></> },
          { key: "d", label: "Ends", render: (x) => date(x.endsOn) },
        ]} />
        <p className="small muted">The customer gets an automatic reminder 90 days before. Follow up with a call.</p>
      </Card>
    </>
  );
}
