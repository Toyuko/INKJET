"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "@/lib/admin";
import { aud, date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const FILTERS = [["", "To price"], ["sent", "Sent"], ["viewed", "Viewed"], ["accepted", "Accepted"], ["declined", "Declined"], ["expired", "Expired"]] as const;

export default function QuotesPage() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const q = useAdmin<{ q: any; biz: string }[]>(`/quotes${status ? `?status=${status}` : ""}`);
  return (
    <>
      <Head title="Quote queue" sub="Price-on-request, big orders and anything the rules sent for review. Send creates the Xero quote, emails the PDF and tells the customer." />
      <div className="tabs">
        {FILTERS.map(([k, l]) => <button key={k} className={status === k ? "on" : ""} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      <Problem error={q.error} />
      <Card>
        <Table
          rows={q.data}
          empty="Queue's clear."
          onRow={(r) => router.push(`/admin/quotes/${r.q.id}`)}
          cols={[
            { key: "n", label: "Request", render: (r) => <><b>{r.q.requestNo}</b>{r.q.xeroQuoteNumber && <div className="small muted">{r.q.xeroQuoteNumber}</div>}</> },
            { key: "b", label: "Business", render: (r) => r.biz },
            { key: "s", label: "Source", render: (r) => label(r.q.source) },
            { key: "why", label: "Why review", render: (r) => <span className="small">{(r.q.routeReasons ?? []).join(", ") || "—"}</span> },
            { key: "st", label: "Status", render: (r) => <Pill value={r.q.status} /> },
            { key: "d", label: "Requested", render: (r) => date(r.q.createdAt) },
            { key: "t", label: "Total inc GST", num: true, render: (r) => aud(r.q.totalCents) },
          ]}
        />
      </Card>
    </>
  );
}
