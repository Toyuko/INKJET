import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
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
  return <div className="err" role="alert">{error instanceof Error ? error.message : String(error)}</div>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty" role="status">
      <b>{title}</b>
      {children && <div className="muted" style={{ marginTop: 6 }}>{children}</div>}
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="muted" role="status" aria-live="polite">
      {label}
    </p>
  );
}

export function ConnectionDot({ online, label }: { online: boolean | null; label?: string }) {
  const text = online == null ? "Checking connection…" : online ? "Connected" : "Offline";
  return (
    <span className={`conn ${online ? "ok" : online === false ? "bad" : ""}`} title={label ?? text} aria-label={text}>
      <i />
      {label ?? text}
    </span>
  );
}

export function ProgressBar({ received, total }: { received: number; total: number | null }) {
  const pct = total && total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null;
  return (
    <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined}>
      <div style={{ width: `${pct ?? 8}%` }} />
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = "Confirm",
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className="dlg"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
    >
      <form
        method="dialog"
        className="dlg-body"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onConfirm();
        }}
      >
        <h2 id={titleId}>{title}</h2>
        <div className="muted">{body}</div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={`btn ${danger ? "danger" : "primary"}`}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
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
