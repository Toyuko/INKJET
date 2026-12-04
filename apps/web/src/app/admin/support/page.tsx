"use client";
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { dateTime, label } from "@/lib/format";
import { Card, Field, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const STATUSES = ["new", "in_progress", "waiting_customer", "return_approved", "resolved", "closed"];

export default function SupportPage() {
  const list = useAdmin<{ s: any; biz: string }[]>("/support");
  const [open, setOpen] = useState<{ s: any; biz: string } | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const rows = list.data
    ?.filter((r) => filter === "all" || ["new", "in_progress", "waiting_customer", "return_approved"].includes(r.s.status))
    .sort((a, b) => Number(b.s.urgency === "line_stopped") - Number(a.s.urgency === "line_stopped"));
  return (
    <>
      <Head title="Support" sub="Line stopped goes to the top. The customer is notified on every status change." />
      <div className="tabs">
        <button className={filter === "open" ? "on" : ""} onClick={() => setFilter("open")}>Open</button>
        <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>All</button>
      </div>
      <Problem error={list.error} />
      {open && <Ticket row={open} onClose={() => setOpen(null)} />}
      <Card>
        <Table
          rows={rows}
          empty="No open tickets."
          onRow={setOpen}
          cols={[
            { key: "n", label: "Ticket", render: (r) => <><b>{r.s.ticketNo}</b>{r.s.urgency === "line_stopped" && <div><span className="pill red">Line stopped</span></div>}</> },
            { key: "b", label: "Business", render: (r) => r.biz },
            { key: "t", label: "Problem", render: (r) => <><b>{label(r.s.problemType)}</b><div className="small">{String(r.s.description).slice(0, 120)}</div></> },
            { key: "e", label: "Error", render: (r) => r.s.errorCode ?? "—" },
            { key: "s", label: "Status", render: (r) => <Pill value={r.s.status} /> },
            { key: "d", label: "Opened", render: (r) => dateTime(r.s.createdAt) },
          ]}
        />
      </Card>
    </>
  );
}

function Ticket({ row, onClose }: { row: { s: any; biz: string }; onClose: () => void }) {
  const t = row.s;
  const [f, setF] = useState({ status: t.status, anserRmaRef: t.anserRmaRef ?? "", outcome: t.outcome ?? "", chargeable: t.chargeable ?? false, replacementIssued: t.replacementIssued });
  const save = useAdminAction((b: unknown) => admin.patch(`/support/${t.id}`, b));
  const snap = t.printerSnapshot;
  return (
    <Card title={`${t.ticketNo} — ${row.biz}`} right={<div className="row"><button className="btn sm" onClick={onClose}>Close</button><button className="btn primary sm" disabled={save.isPending} onClick={() => save.mutate(f, { onSuccess: onClose })}>Save</button></div>}>
      <Problem error={save.error} />
      <div className="grid2">
        <div>
          <p style={{ marginTop: 0 }}><b>{label(t.problemType)}</b> · {label(t.urgency)}</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{t.description}</p>
          {snap && (
            <div className="note small">
              Printer status when the ticket was raised: {snap.reachable ? "reachable" : "not reachable"}
              {snap.model ? ` · ${snap.model}` : ""}{snap.firmware ? ` · firmware ${snap.firmware}` : ""}
              {snap.inkAlarms?.length ? ` · ink alarms ${snap.inkAlarms.join(", ")}` : ""}
            </div>
          )}
          {t.problemType === "cartridge" && <div className="warn small" style={{ marginTop: 8 }}>Cartridge claims need the cartridge serial photo and a test print. Mishandled, damaged, dropped or dried-out (unclipped) cartridges are out of warranty immediately.</div>}
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <Field label="Status">
            <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          </Field>
          <Field label="ANSER RMA reference"><input value={f.anserRmaRef} onChange={(e) => setF({ ...f, anserRmaRef: e.target.value })} /></Field>
          <Field label="Outcome"><textarea value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })} /></Field>
          <label className="check"><input type="checkbox" checked={f.chargeable} onChange={(e) => setF({ ...f, chargeable: e.target.checked })} /> Chargeable</label>
          <label className="check"><input type="checkbox" checked={f.replacementIssued} onChange={(e) => setF({ ...f, replacementIssued: e.target.checked })} /> Replacement issued</label>
          {!t.returnApproved && <button className="btn sm" onClick={() => save.mutate({ returnApproved: true, status: "return_approved" }, { onSuccess: onClose })}>Approve return (sends return instructions)</button>}
        </div>
      </div>
    </Card>
  );
}
