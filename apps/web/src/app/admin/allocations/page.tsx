"use client";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { Head, Pill, Problem, Table, Card } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function AllocationsPage() {
  const q = useAdmin<any[]>("/allocations");
  const map = useAdmin<{ boundaries: null; boundariesNote: string; pins: { postcode: string; source: string; agentName: string }[] }>("/area-map");
  const decide = useAdminAction((b: { id: string; status: "approved" | "rejected" }) => admin.post(`/allocations/${b.id}/decide`, { status: b.status, note: "staff review" }));
  return (
    <>
      <Head title="Allocations and area" sub="Approved allocations show “do not quote”. Area Map lists postcodes only — no street, name, phone or email, and no fabricated boundaries." />
      <Problem error={q.error ?? map.error ?? decide.error} />
      <Card title="Nominations">
        <Table
          rows={q.data}
          empty="No nominations."
          cols={[
            { key: "b", label: "Business", render: (x) => <><b>{x.businessName}</b><div className="small muted">{x.agentName}</div></> },
            { key: "w", label: "Staff warning", render: (x) => x.staffWarning ?? "—" },
            { key: "s", label: "Status", render: (x) => <Pill value={x.status} /> },
            {
              key: "x",
              label: "",
              render: (x) => x.status === "nominated" ? (
                <div className="row">
                  <button className="btn sm primary" type="button" onClick={() => decide.mutate({ id: x.id, status: "approved" })}>Approve</button>
                  <button className="btn sm" type="button" onClick={() => decide.mutate({ id: x.id, status: "rejected" })}>Reject</button>
                </div>
              ) : null,
            },
          ]}
        />
      </Card>
      <Card title="Area Map (postcodes)">
        <p className="small muted">{map.data?.boundariesNote}</p>
        <Table
          rows={map.data?.pins}
          empty="No pins."
          cols={[
            { key: "p", label: "Postcode", render: (x) => <b>{x.postcode}</b> },
            { key: "a", label: "Agent", render: (x) => x.agentName },
            { key: "s", label: "Source", render: (x) => x.source },
          ]}
        />
      </Card>
    </>
  );
}
