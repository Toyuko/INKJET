import type { ReactNode } from "react";
import { STATUS_LABEL, type ConsoleStatus } from "@ijp/shared";

export function Header({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row">{children}</div>
    </div>
  );
}

export function Card({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="card">
      {(title || right) && (
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
          {title && <h2 style={{ margin: 0 }}>{title}</h2>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusPill({ status }: { status: ConsoleStatus }) {
  return <span className={`pill ${status}`}>{STATUS_LABEL[status]}</span>;
}

export function InkBars({ levels }: { levels: (number | null)[] }) {
  if (!levels.length) return <span className="muted">—</span>;
  return (
    <span className="ink" title={levels.map((l, i) => `Head ${i + 1}: ${l == null ? "no cartridge" : `${l}%`}`).join("\n")}>
      {levels.map((l, i) => (
        <i key={i} className={l != null && l <= 15 ? "low" : ""}>
          <b style={{ width: `${l ?? 0}%` }} />
        </i>
      ))}
    </span>
  );
}

export function Field(props: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      {props.label}
      {props.children}
      {props.hint && <span className="small muted">{props.hint}</span>}
    </label>
  );
}

export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  return <div className="err">{error instanceof Error ? error.message : String(error)}</div>;
}

export const ago = (iso: string | null | undefined) => {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-AU");
};

export const mb = (bytes: number) => `${(bytes / 1_048_576).toFixed(0)} MB`;
