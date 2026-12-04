"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "@/lib/admin";
import { date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function CustomersPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const list = useAdmin<any[]>(`/customers${q.trim().length > 1 ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
  return (
    <>
      <Head title="Customers" sub="Businesses, agents and distributors.">
        <input className="btn" style={{ width: 280, cursor: "text" }} placeholder="Search name or ABN" value={q} onChange={(e) => setQ(e.target.value)} />
      </Head>
      <Problem error={list.error} />
      <Card>
        <Table
          rows={list.data}
          onRow={(b) => router.push(`/admin/customers/${b.id}`)}
          cols={[
            { key: "n", label: "Business", render: (b) => <><b>{b.name}</b><div className="small muted">ABN {b.abn ?? "—"}</div></> },
            { key: "t", label: "Type", render: (b) => label(b.type) },
            { key: "a", label: "Access", render: (b) => <Pill value={b.accessLevel} /> },
            { key: "p", label: "Pays by", render: (b) => (b.paymentMethodsAllowed ?? []).map(label).join(", ") },
            { key: "s", label: "Shares printer status", render: (b) => (b.sharesPrinterStatus ? "Yes" : "No") },
            { key: "d", label: "Joined", render: (b) => date(b.createdAt) },
          ]}
        />
      </Card>
    </>
  );
}
