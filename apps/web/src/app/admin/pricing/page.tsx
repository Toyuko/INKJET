"use client";
/** Price groups, contract prices, quantity breaks, freight rules and the block list. Admin only. */
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { Card, Head, Problem } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const TABLES = [
  ["groups", "Price groups", "groups"],
  ["contracts", "Contract prices", "contracts"],
  ["breaks", "Quantity breaks", "breaks"],
  ["freight", "Freight rules", "freight"],
  ["blockList", "Block list", "block_list"],
] as const;

export default function PricingPage() {
  const q = useAdmin<Record<string, any[]>>("/pricing");
  const [tab, setTab] = useState<(typeof TABLES)[number]>(TABLES[0]);
  const [text, setText] = useState<string | null>(null);
  const save = useAdminAction((rows: unknown[]) => admin.put(`/pricing/${tab[2]}`, rows));
  const rows = (q.data?.[tab[0]] ?? []).map((r: any) => (tab[0] === "contracts" ? r.c : r));
  const cols = rows.length ? Object.keys(rows[0]).filter((k) => !["createdAt", "updatedAt"].includes(k)) : [];

  return (
    <>
      <Head title="Pricing" sub="Worked out on the server only. Customers see their own price in the app and on the quote — never on public pages or shares." />
      <div className="tabs">
        {TABLES.map((t) => <button key={t[0]} className={tab[0] === t[0] ? "on" : ""} onClick={() => (setTab(t), setText(null))}>{t[1]}</button>)}
      </div>
      <Problem error={q.error ?? save.error} />
      <Card
        title={tab[1]}
        right={
          text === null ? (
            <button className="btn sm" onClick={() => setText(JSON.stringify(rows, null, 2))}>Edit as JSON</button>
          ) : (
            <div className="row">
              <button className="btn sm" onClick={() => setText(null)}>Cancel</button>
              <button
                className="btn primary sm"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(text);
                    if (!Array.isArray(parsed)) throw new Error("Needs a list [ … ]");
                    if (confirm(`Replace all ${tab[1].toLowerCase()} with ${parsed.length} rows?`)) save.mutate(parsed, { onSuccess: () => setText(null) });
                  } catch (e) {
                    alert((e as Error).message);
                  }
                }}
              >
                Replace table
              </button>
            </div>
          )
        }
      >
        {text !== null ? (
          <textarea className="mono" style={{ width: "100%", minHeight: 420, border: "1px solid var(--line)", borderRadius: 8, padding: 10 }} value={text} onChange={(e) => setText(e.target.value)} />
        ) : rows.length === 0 ? (
          <p className="muted">Empty.</p>
        ) : (
          <div className="scroll">
            <table className="list">
              <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}{tab[0] === "contracts" && <><th>Business</th><th>Product</th></>}</tr></thead>
              <tbody>
                {rows.map((r: any, i: number) => (
                  <tr key={i}>
                    {cols.map((c) => <td key={c} className="small">{r[c] == null ? "—" : Array.isArray(r[c]) ? r[c].join(", ") : String(r[c])}</td>)}
                    {tab[0] === "contracts" && <><td className="small">{q.data?.contracts?.[i]?.biz ?? "—"}</td><td className="small">{q.data?.contracts?.[i]?.product ?? "—"}</td></>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted">Cents everywhere (12345 = $123.45). Percentages as decimals (0.10 = 10%). Every change is in the audit log.</p>
      </Card>
    </>
  );
}
