"use client";
/** Manuals, brochures, guides and software. Files with prices can only go to agents or staff. */
import { useState } from "react";
import { admin, uploadAdminFile, useAdmin, useAdminAction } from "@/lib/admin";
import { dateTime, label } from "@/lib/format";
import { Card, Field, Head, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const AUDIENCES = ["public", "registered", "approved", "registered_model", "agents", "staff"] as const;

export default function DocumentsPage() {
  const docs = useAdmin<any[]>("/documents");
  const log = useAdmin<any[]>("/downloads/log");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const patch = useAdminAction(({ id, b }: { id: string; b: unknown }) => admin.patch(`/documents/${id}`, b));
  const rows = docs.data?.filter((d) => !q || `${d.title} ${d.section} ${d.fileName}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Head title="Documents" sub="The Downloads library. Replacing a file keeps the old one archived.">
        <input className="btn" style={{ width: 240, cursor: "text" }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" onClick={() => setAdding(true)}>Add document</button>
      </Head>
      <Problem error={docs.error ?? patch.error} />
      {adding && <AddDoc onClose={() => setAdding(false)} />}
      <Card>
        <Table
          rows={rows}
          cols={[
            { key: "t", label: "Document", render: (d) => <><b>{d.title}</b><div className="small muted">{d.section} · {d.fileName}</div></> },
            { key: "v", label: "Version", render: (d) => d.version ?? "—" },
            {
              key: "a",
              label: "Who can download",
              render: (d) => (
                <select className="btn sm" value={d.audience} onChange={(e) => patch.mutate({ id: d.id, b: { audience: e.target.value } })}>
                  {AUDIENCES.filter((a) => !d.containsPrices || a === "agents" || a === "staff").map((a) => <option key={a} value={a}>{label(a)}</option>)}
                </select>
              ),
            },
            { key: "p", label: "Prices", render: (d) => (d.containsPrices ? <span className="pill red">Has prices</span> : d.priceChecked ? <span className="pill green">Checked</span> : <span className="pill amber">Not checked</span>) },
            { key: "w", label: "Watermark", render: (d) => (d.watermark ? "Yes" : "—") },
            { key: "x", label: "", render: (d) => <button className="btn sm" onClick={() => patch.mutate({ id: d.id, b: { active: !d.active } })}>{d.active ? "Hide" : "Show"}</button> },
          ]}
        />
      </Card>
      <Card title="Recent downloads">
        <Table rows={log.data?.slice(0, 50)} cols={[{ key: "d", label: "Document", render: (l) => l.doc }, { key: "u", label: "By", render: (l) => l.user ?? "—" }, { key: "t", label: "When", render: (l) => dateTime(l.l.at) }]} />
      </Card>
    </>
  );
}

function AddDoc({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ title: "", section: "", audience: "registered" as string, version: "", containsPrices: false, priceChecked: false, watermark: false });
  const add = useAdminAction(async () => {
    if (!file) throw new Error("Choose a file.");
    const storageKey = await uploadAdminFile(file);
    return admin.post("/documents", { ...f, fileName: file.name, storageKey, productTags: [] });
  });
  return (
    <Card title="Add a document" right={<button className="btn sm" onClick={onClose}>Cancel</button>}>
      <div className="grid3">
        <Field label="File"><input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Field>
        <Field label="Title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Section"><input value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} placeholder="Manuals and Quick Start Guides" /></Field>
        <Field label="Who can download">
          <select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>
            {AUDIENCES.filter((a) => !f.containsPrices || a === "agents" || a === "staff").map((a) => <option key={a} value={a}>{label(a)}</option>)}
          </select>
        </Field>
        <Field label="Version"><input value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} placeholder="Rev Nov 2026" /></Field>
      </div>
      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
        <label className="check"><input type="checkbox" checked={f.containsPrices} onChange={(e) => setF({ ...f, containsPrices: e.target.checked, audience: e.target.checked ? "agents" : f.audience, priceChecked: false })} /> This file shows prices (agents or staff only)</label>
        {!f.containsPrices && <label className="check"><input type="checkbox" checked={f.priceChecked} onChange={(e) => setF({ ...f, priceChecked: e.target.checked })} /> I've checked it — contains no prices</label>}
        <label className="check"><input type="checkbox" checked={f.watermark} onChange={(e) => setF({ ...f, watermark: e.target.checked })} /> Watermark with the downloader's business name</label>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" disabled={add.isPending || !file || !f.title || !f.section || (!f.containsPrices && !f.priceChecked)} onClick={() => add.mutate(undefined, { onSuccess: onClose })}>{add.isPending ? "Uploading…" : "Add"}</button>
        <Problem error={add.error} />
      </div>
    </Card>
  );
}
