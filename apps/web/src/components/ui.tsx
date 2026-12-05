"use client";
import type { ReactNode } from "react";

export function Head({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}

export function Card({ title, right, children }: { title?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      {(title || right) && (
        <div className="row between" style={{ marginBottom: 10 }}>
          {title && <h2 style={{ margin: 0 }}>{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
      {hint && <span className="small muted">{hint}</span>}
    </label>
  );
}

export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  return <div className="err" style={{ margin: "10px 0" }}>{error instanceof Error ? error.message : String(error)}</div>;
}

const TONE: Record<string, string> = {
  approved: "green", active: "green", accepted: "green", paid: "green", resolved: "green", printing: "green", sent: "green", published: "green", online: "green", quoted: "green", dispatched: "green", delivered: "green",
  awaiting_approval: "amber", pending: "amber", requested: "amber", draft: "amber", new: "amber", in_progress: "blue", waiting_customer: "blue", not_reachable: "amber", needs_retake: "amber", scheduled: "blue", conflict: "red", awaiting_payment: "amber",
  declined: "red", suspended: "red", rejected: "red", alarm: "red", clawed_back: "red", line_stopped: "red", offline: "red", expired: "red", payment_failed: "red", refunded: "amber", cancelled: "red",
};

export function Pill({ value, children }: { value: string | null | undefined; children?: ReactNode }) {
  const v = value ?? "";
  return <span className={`pill ${TONE[v] ?? ""}`}>{children ?? (v ? v.replace(/_/g, " ") : "—")}</span>;
}

export interface Col<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  num?: boolean;
}

export function Table<T>({ rows, cols, empty = "Nothing here.", onRow }: { rows: T[] | undefined; cols: Col<T>[]; empty?: string; onRow?: (row: T) => void }) {
  if (!rows) return <p className="muted">Loading…</p>;
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="scroll">
      <table className="list">
        <thead>
          <tr>{cols.map((c) => <th key={c.key} className={c.num ? "num" : undefined}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} onClick={onRow ? () => onRow(r) : undefined} style={onRow ? { cursor: "pointer" } : undefined}>
              {cols.map((c) => <td key={c.key} className={c.num ? "num" : undefined}>{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
