"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useAdmin } from "@/lib/admin";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const FILTERS = [
  ["", "To price", "quoteQueue"],
  ["sent", "Sent", "quoteSent"],
  ["viewed", "Viewed", "quoteViewed"],
  ["accepted", "Accepted", "quoteAccepted"],
  ["declined", "Declined", ""],
  ["expired", "Expired", ""],
] as const;

function daysWaiting(iso: string | Date | null | undefined) {
  if (!iso) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
}

function Body() {
  const router = useRouter();
  const search = useSearchParams();
  const initial = search.get("status") ?? "";
  const [status, setStatus] = useState(initial);
  const [qtext, setQtext] = useState("");
  const counts = useAdmin<Record<string, number>>("/dashboard");
  const q = useAdmin<{ q: any; biz: string }[]>(`/quotes${status ? `?status=${status}` : ""}`);

  const rows = useMemo(() => {
    const all = q.data ?? [];
    const needle = qtext.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((r) => [r.q.requestNo, r.q.xeroQuoteNumber, r.biz, ...(r.q.routeReasons ?? [])].join(" ").toLowerCase().includes(needle));
  }, [q.data, qtext]);

  const empty =
    status === ""
      ? "Queue's clear — nothing waiting to be priced."
      : `No ${label(status) || status} quotes.`;

  return (
    <>
      <Head title="Quote queue" sub="Price-on-request, big orders and anything the rules sent for review. Send creates the Xero quote, emails the PDF and tells the customer.">
        <input className="btn" style={{ width: 260, cursor: "text" }} placeholder="Search request, Xero # or business" value={qtext} onChange={(e) => setQtext(e.target.value)} />
      </Head>
      <div className="tabs">
        {FILTERS.map(([k, l, countKey]) => {
          const n = countKey ? counts.data?.[countKey] : undefined;
          return (
            <button
              key={k || "queue"}
              className={status === k ? "on" : ""}
              onClick={() => {
                setStatus(k);
                router.replace(k ? `/admin/quotes?status=${k}` : "/admin/quotes");
              }}
            >
              {l}{typeof n === "number" ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>
      <Problem error={q.error ?? counts.error} />
      <Card>
        <Table
          rows={q.data ? rows : undefined}
          empty={empty}
          onRow={(r) => router.push(`/admin/quotes/${r.q.id}`)}
          cols={[
            { key: "n", label: "Request", render: (r) => <><b>{r.q.requestNo}</b>{r.q.xeroQuoteNumber && <div className="small muted">{r.q.xeroQuoteNumber}</div>}</> },
            { key: "b", label: "Business", render: (r) => <Link href={`/admin/customers/${r.q.businessId}`} onClick={(e) => e.stopPropagation()}>{r.biz}</Link> },
            { key: "s", label: "Source", render: (r) => label(r.q.source) },
            { key: "why", label: "Why review", render: (r) => <span className="small">{(r.q.routeReasons ?? []).join(", ") || "—"}</span> },
            { key: "st", label: "Status", render: (r) => <Pill value={r.q.status} /> },
            {
              key: "d",
              label: "Waiting",
              render: (r) => {
                const days = daysWaiting(r.q.createdAt);
                const stale = status === "" && (days ?? 0) >= 2;
                return (
                  <>
                    <span className={stale ? "pill amber" : undefined}>{days == null ? "—" : days === 0 ? "Today" : `${days}d`}</span>
                    <div className="small muted">{date(r.q.createdAt)} · {ago(r.q.createdAt)}</div>
                  </>
                );
              },
            },
            { key: "t", label: "Total inc GST", num: true, render: (r) => aud(r.q.totalCents) },
          ]}
        />
      </Card>
    </>
  );
}

export default function QuotesPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
