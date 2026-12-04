"use client";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { aud, date } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function CommissionsPage() {
  const list = useAdmin<{ e: any; agent: string }[]>("/commissions");
  const act = useAdminAction(({ id, action }: { id: string; action: string }) => admin.post(`/commissions/${id}/${action}`));
  const owed = (list.data ?? []).filter((r) => r.e.status === "approved").reduce((s, r) => s + r.e.amountCents, 0);
  return (
    <>
      <Head title="Agent commission" sub="Earned on paid printer and machine sales. Never on consumables. Held until the hold period ends." />
      <div className="grid4" style={{ marginBottom: 16 }}>
        <div className="stat"><b>{aud(owed)}</b><span>Approved, not yet paid</span></div>
      </div>
      <Problem error={list.error ?? act.error} />
      <Card>
        <Table
          rows={list.data}
          empty="No commission yet."
          cols={[
            { key: "a", label: "Agent", render: (r) => <b>{r.agent}</b> },
            { key: "q", label: "Deal", render: (r) => <span className="mono small">{r.e.quoteId?.slice(0, 8) ?? "—"}</span> },
            { key: "b", label: "Base ex GST", num: true, render: (r) => aud(r.e.baseCents) },
            { key: "r", label: "Rate", num: true, render: (r) => `${Math.round(Number(r.e.rate) * 100)}%` },
            { key: "c", label: "Commission", num: true, render: (r) => <b>{aud(r.e.amountCents)}</b> },
            { key: "h", label: "Hold until", render: (r) => date(r.e.holdUntil) },
            { key: "s", label: "Status", render: (r) => <Pill value={r.e.status} /> },
            {
              key: "x",
              label: "",
              render: (r) => (
                <div className="row">
                  {r.e.status === "pending" && <button className="btn sm primary" onClick={() => act.mutate({ id: r.e.id, action: "approve" })}>Approve</button>}
                  {r.e.status === "approved" && <button className="btn sm" onClick={() => act.mutate({ id: r.e.id, action: "paid" })}>Mark paid</button>}
                  {r.e.status !== "clawed_back" && <button className="btn sm danger" onClick={() => confirm("Claw back this commission?") && act.mutate({ id: r.e.id, action: "claw_back" })}>Claw back</button>}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
