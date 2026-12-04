"use client";
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { dateTime, label } from "@/lib/format";
import { Card, Field, Head, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const AREAS = ["approvals", "quotes", "support", "returns", "videos", "agents", "campaigns"];

export default function StaffPage() {
  const staff = useAdmin<{ s: any; name: string; email: string }[]>("/staff");
  const auditLog = useAdmin<any[]>("/audit");
  const [f, setF] = useState({ email: "", role: "staff", areas: [] as string[] });
  const save = useAdminAction(() => admin.post("/staff", f));
  return (
    <>
      <Head title="Staff & audit" sub="Staff see their areas. Admins see everything, including prices, rewards and commission." />
      <Problem error={staff.error ?? save.error} />
      <div className="grid2">
        <Card title="Team">
          <Table rows={staff.data} cols={[{ key: "n", label: "Name", render: (x) => <><b>{x.name}</b><div className="small muted">{x.email}</div></> }, { key: "r", label: "Role", render: (x) => label(x.s.role) }, { key: "a", label: "Areas", render: (x) => (x.s.areas ?? []).map(label).join(", ") || "—" }]} />
        </Card>
        <Card title="Add or change a staff member">
          <div style={{ display: "grid", gap: 10 }}>
            <Field label="Email (they create their account first)"><input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="Role"><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="staff">Staff</option><option value="admin">Admin</option></select></Field>
            <div className="row">{AREAS.map((a) => <label key={a} className="check"><input type="checkbox" checked={f.areas.includes(a)} onChange={(e) => setF({ ...f, areas: e.target.checked ? [...f.areas, a] : f.areas.filter((x) => x !== a) })} /> {label(a)}</label>)}</div>
            <button className="btn primary" disabled={!f.email || save.isPending} onClick={() => save.mutate(undefined)}>Save</button>
          </div>
        </Card>
      </div>
      <Card title="Audit log (latest 500)">
        <Table rows={auditLog.data} cols={[{ key: "t", label: "When", render: (x) => dateTime(x.at) }, { key: "a", label: "Action", render: (x) => label(x.action) }, { key: "e", label: "On", render: (x) => <span className="small">{x.entityType} {String(x.entityId ?? "").slice(0, 8)}</span> }, { key: "u", label: "By", render: (x) => <span className="small mono">{String(x.actorUserId ?? "system").slice(0, 10)}</span> }]} />
      </Card>
    </>
  );
}
