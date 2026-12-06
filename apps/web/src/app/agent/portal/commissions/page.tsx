"use client";
/** Hardware commission entries. Amounts only — never the customer's sell price. */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { aud, date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function AgentCommissionsPage() {
  const rows = useQuery({ queryKey: ["agent-commissions"], queryFn: () => api.agents.commissions() });
  return (
    <>
      <PortalHead title="Commissions" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Commission on paid printer and machine sales from your referred customers. Request a payout from Earnings." />
      <Card>
        <Table
          rows={rows.data}
          empty="No commission yet. It starts when a referred customer pays for a printer or machine."
          cols={[
            { key: "d", label: "Created", render: (r) => date(r.createdAt) },
            { key: "m", label: "Statement month", render: (r) => r.statementMonth ?? "—" },
            { key: "r", label: "Rate", num: true, render: (r) => `${(Number(r.rate) * 100).toFixed(1).replace(/\.0$/, "")}%` },
            { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
            { key: "p", label: "Payable from", render: (r) => (r.payableFrom ? date(r.payableFrom) : "—") },
            { key: "a", label: "Commission", num: true, render: (r) => aud(r.amountCents) },
          ]}
        />
        <Problem error={rows.error} />
      </Card>
    </>
  );
}
