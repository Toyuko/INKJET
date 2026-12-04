"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "@/lib/admin";
import { ago, date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const ACCESS = [
  ["", "All"],
  ["awaiting_approval", "Awaiting approval"],
  ["approved", "Approved"],
  ["suspended", "Suspended"],
  ["declined", "Declined"],
] as const;

export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [access, setAccess] = useState("");
  const params = new URLSearchParams();
  if (q.trim().length > 1) params.set("q", q.trim());
  if (access) params.set("access", access);
  const qs = params.toString();
  const list = useAdmin<any[]>(`/customers${qs ? `?${qs}` : ""}`);
  return (
    <>
      <Head title="Customers" sub="Businesses, agents and distributors. Approve new accounts from here or the Approvals inbox.">
        <input className="btn" style={{ width: 280, cursor: "text" }} placeholder="Search name or ABN" value={q} onChange={(e) => setQ(e.target.value)} />
      </Head>
      <div className="tabs">
        {ACCESS.map(([k, l]) => (
          <button key={k || "all"} className={access === k ? "on" : ""} onClick={() => setAccess(k)}>{l}</button>
        ))}
      </div>
      <Problem error={list.error} />
      <Card>
        <Table
          rows={list.data}
          empty={access === "awaiting_approval" ? "No businesses awaiting approval." : "No customers match."}
          onRow={(b) => router.push(`/admin/customers/${b.id}`)}
          cols={[
            { key: "n", label: "Business", render: (b) => <><b>{b.name}</b><div className="small muted">ABN {b.abn ?? "—"}</div></> },
            { key: "t", label: "Type", render: (b) => label(b.type) },
            { key: "a", label: "Access", render: (b) => <Pill value={b.accessLevel} /> },
            { key: "p", label: "Pays by", render: (b) => (b.paymentMethodsAllowed ?? []).map(label).join(", ") || "—" },
            { key: "s", label: "Shares printer status", render: (b) => (b.sharesPrinterStatus ? "Yes" : "No") },
            { key: "d", label: "Joined", render: (b) => <>{date(b.createdAt)}<div className="small muted">{ago(b.createdAt)}</div></> },
          ]}
        />
      </Card>
    </>
  );
}
