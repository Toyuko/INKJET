"use client";
/** Every printer we know about. Pre-load existing customers' printers (they just tap Claim) and print QR sticker sheets. */
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { date } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function EquipmentPage() {
  const [q, setQ] = useState("");
  const list = useAdmin<{ e: any; biz: string | null }[]>(`/equipment${q.trim().length > 1 ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
  const [sel, setSel] = useState<string[]>([]);
  const [csv, setCsv] = useState<string | null>(null);
  const sheet = useAdminAction(async () => {
    const r = await admin.post<{ url: string }>("/equipment/qr-sheet", { equipmentIds: sel });
    window.open(r.url, "_blank", "noopener");
  });
  const preload = useAdminAction(async (text: string) => {
    const [head, ...lines] = text.trim().split(/\r?\n/);
    const keys = head!.split(",").map((h) => h.trim());
    const rows = lines.filter(Boolean).map((l) => Object.fromEntries(l.split(",").map((v, i) => [keys[i], v.trim() || undefined])));
    return admin.post<{ added: number }>("/equipment/preload", { rows });
  });

  return (
    <>
      <Head title="Equipment & QR stickers" sub="QR stickers carry the printer's own unguessable code (and its MAC once saved in the Printer Console).">
        <input className="btn" style={{ width: 240, cursor: "text" }} placeholder="Serial or business" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={() => setCsv("model,serial,invoiceNo,purchaseDate,edcCode\n")}>Pre-load printers</button>
        <button className="btn primary" disabled={!sel.length || sheet.isPending} onClick={() => sheet.mutate(undefined)}>QR sheet ({sel.length})</button>
      </Head>
      <Problem error={list.error ?? sheet.error ?? preload.error} />
      {csv !== null && (
        <Card title="Pre-load printers (CSV)" right={<div className="row"><button className="btn sm" onClick={() => setCsv(null)}>Cancel</button><button className="btn primary sm" disabled={preload.isPending} onClick={() => preload.mutate(csv, { onSuccess: () => setCsv(null) })}>Add</button></div>}>
          <textarea className="mono" style={{ width: "100%", minHeight: 200, border: "1px solid var(--line)", borderRadius: 8, padding: 10 }} value={csv} onChange={(e) => setCsv(e.target.value)} />
          <p className="small muted">One printer per line. Optional column businessId links it straight to a customer. Dates as YYYY-MM-DD.</p>
        </Card>
      )}
      {preload.data != null && <div className="note">Added {(preload.data as { added: number }).added} printers.</div>}
      <Card>
        <Table
          rows={list.data}
          cols={[
            { key: "c", label: "", render: (r) => <input type="checkbox" checked={sel.includes(r.e.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, r.e.id] : s.filter((x) => x !== r.e.id)))} /> },
            { key: "m", label: "Printer", render: (r) => <><b>{r.e.model}</b><div className="small mono muted">{r.e.serial}</div></> },
            { key: "b", label: "Business", render: (r) => r.biz ?? <span className="muted">Not claimed</span> },
            { key: "s", label: "Status", render: (r) => <Pill value={r.e.status} /> },
            { key: "i", label: "Invoice", render: (r) => r.e.invoiceNo ?? "—" },
            { key: "w", label: "Warranty to", render: (r) => date(r.e.warrantyEndsOn) },
            { key: "f", label: "Firmware", render: (r) => r.e.firmwareRead ?? "—" },
          ]}
        />
      </Card>
    </>
  );
}
