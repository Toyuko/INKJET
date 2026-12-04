"use client";
/** v3 fleet view — ONLY customers who turned on "Share printer status with INKJETPRINT". Read-only: no start/stop from here, ever. */
import { useAdmin } from "@/lib/admin";
import { ago } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

type Fleet = {
  printers: { business: string; name: string; mac: string; model: string | null; status: string | null; lastCheckedAt: string | null; firmware: string | null }[];
  gateways: { business: string; name: string; pcName: string | null; appVersion: string | null; lastSeenAt: string | null; online: boolean }[];
};

export default function FleetPage() {
  const f = useAdmin<Fleet>("/fleet");
  const alarms = f.data?.printers.filter((p) => p.status === "alarm").length ?? 0;
  return (
    <>
      <Head title="Printer fleet" sub="Customers who share printer status with us. Status only — nothing here can start or stop a printer." />
      <Problem error={f.error} />
      <div className="grid4" style={{ marginBottom: 16 }}>
        <div className="stat"><b>{f.data?.printers.length ?? "…"}</b><span>Shared printers</span></div>
        <div className={`stat ${alarms ? "hot" : ""}`}><b>{f.data ? alarms : "…"}</b><span>In alarm</span></div>
        <div className="stat"><b>{f.data?.gateways.length ?? "…"}</b><span>Site Gateways</span></div>
        <div className={`stat ${f.data?.gateways.some((g) => !g.online) ? "hot" : ""}`}><b>{f.data?.gateways.filter((g) => !g.online).length ?? "…"}</b><span>Gateways offline</span></div>
      </div>
      <Card title="Printers">
        <Table
          rows={f.data?.printers}
          empty="No customers share printer status yet."
          cols={[
            { key: "b", label: "Business", render: (p) => p.business },
            { key: "n", label: "Printer", render: (p) => <><b>{p.name}</b><div className="small mono muted">{p.mac}</div></> },
            { key: "m", label: "Model", render: (p) => p.model ?? "—" },
            { key: "s", label: "Status", render: (p) => <Pill value={p.status ?? "not_checked"} /> },
            { key: "f", label: "Firmware", render: (p) => p.firmware ?? "—" },
            { key: "t", label: "Last checked", render: (p) => ago(p.lastCheckedAt) },
          ]}
        />
      </Card>
      <Card title="Site Gateways (all customers)">
        <Table
          rows={f.data?.gateways}
          empty="No Site Gateways yet."
          cols={[
            { key: "b", label: "Business", render: (g) => g.business },
            { key: "n", label: "Gateway", render: (g) => <><b>{g.name}</b><div className="small muted">{g.pcName ?? ""}</div></> },
            { key: "v", label: "App version", render: (g) => g.appVersion ?? "—" },
            { key: "s", label: "Status", render: (g) => <Pill value={g.online ? "online" : "offline"} /> },
            { key: "t", label: "Last seen", render: (g) => ago(g.lastSeenAt) },
          ]}
        />
      </Card>
    </>
  );
}
