"use client";
import { useState } from "react";
import { PRICE_DISPLAY_MODES } from "@ijp/shared";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { aud, label } from "@/lib/format";
import { Card, Field, Head, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = { p: any; rrpCents: number | null; buyCents: number | null; category: string };

export default function CataloguePage() {
  const list = useAdmin<Row[]>("/products");
  const [edit, setEdit] = useState<Row | null>(null);
  const [q, setQ] = useState("");
  const rows = list.data?.filter((r) => !q || `${r.p.name} ${r.p.sku} ${r.category}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Head title="Products" sub="Names, specs, display rules and prices. Prices here are admin-only and never sent to public pages.">
        <input className="btn" style={{ width: 260, cursor: "text" }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </Head>
      <Problem error={list.error} />
      {edit && <Editor row={edit} onClose={() => setEdit(null)} />}
      <Card>
        <Table
          rows={rows}
          onRow={setEdit}
          cols={[
            { key: "s", label: "SKU", render: (r) => <span className="mono">{r.p.sku}</span> },
            { key: "n", label: "Product", render: (r) => <><b>{r.p.name}</b><div className="small muted">{r.category}</div></> },
            { key: "k", label: "Kind", render: (r) => label(r.p.kind) },
            { key: "d", label: "Price shown as", render: (r) => label(r.p.priceDisplayMode) },
            { key: "r", label: "RRP ex GST", num: true, render: (r) => aud(r.rrpCents) },
            { key: "a", label: "Active", render: (r) => (r.p.active && !r.p.hiddenReason ? "Yes" : <span className="pill amber">{r.p.hiddenReason ?? "Hidden"}</span>) },
          ]}
        />
      </Card>
    </>
  );
}

function Editor({ row, onClose }: { row: Row; onClose: () => void }) {
  const [f, setF] = useState<any>({
    name: row.p.name, shortDescription: row.p.shortDescription ?? "", keySpecs: row.p.keySpecs ?? "", compatibleWith: row.p.compatibleWith ?? "",
    priceDisplayMode: row.p.priceDisplayMode, warrantyText: row.p.warrantyText ?? "", stockStatus: row.p.stockStatus ?? "", leadTime: row.p.leadTime ?? "",
    xeroItemCode: row.p.xeroItemCode ?? "", active: row.p.active, rrpCents: row.rrpCents, distributorBuyCents: row.buyCents,
  });
  const save = useAdminAction(() => admin.patch(`/products/${row.p.id}`, { ...f, warrantyText: row.p.kind === "consumable" ? undefined : f.warrantyText }));
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Card title={`Edit ${row.p.sku}`} right={<div className="row"><button className="btn sm" onClick={onClose}>Close</button><button className="btn primary sm" disabled={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Save</button></div>}>
      <Problem error={save.error} />
      <div className="grid3">
        <Field label="Name"><input value={f.name} onChange={set("name")} /></Field>
        <Field label="Price shown as">
          <select value={f.priceDisplayMode} onChange={set("priceDisplayMode")}>{PRICE_DISPLAY_MODES.map((m) => <option key={m} value={m}>{label(m)}</option>)}</select>
        </Field>
        <Field label="Xero item code"><input value={f.xeroItemCode} onChange={set("xeroItemCode")} /></Field>
        <Field label="RRP ex GST ($)"><input type="number" step="0.01" value={f.rrpCents == null ? "" : f.rrpCents / 100} onChange={(e) => setF({ ...f, rrpCents: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></Field>
        <Field label="Distributor buy ex GST ($)"><input type="number" step="0.01" value={f.distributorBuyCents == null ? "" : f.distributorBuyCents / 100} onChange={(e) => setF({ ...f, distributorBuyCents: e.target.value ? Math.round(Number(e.target.value) * 100) : null })} /></Field>
        <Field label="Stock / lead time"><input value={f.stockStatus} onChange={set("stockStatus")} placeholder="In stock" /></Field>
      </div>
      <div className="grid2" style={{ marginTop: 10 }}>
        <Field label="Short description"><textarea value={f.shortDescription} onChange={set("shortDescription")} /></Field>
        <Field label="Key specs (separate with ·)"><textarea value={f.keySpecs} onChange={set("keySpecs")} /></Field>
        <Field label="Works with (separate with ;)"><textarea value={f.compatibleWith} onChange={set("compatibleWith")} /></Field>
        {row.p.kind === "consumable" ? (
          <div className="warn small">Cartridges and ink never show a warranty period. The app shows: mishandled, damaged, dropped or dried-out (unclipped) cartridges are out of warranty immediately.</div>
        ) : (
          <Field label="Warranty text"><textarea value={f.warrantyText} onChange={set("warrantyText")} /></Field>
        )}
      </div>
      <label className="check" style={{ marginTop: 10 }}><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active in the app</label>
    </Card>
  );
}
