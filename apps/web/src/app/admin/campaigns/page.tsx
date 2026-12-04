"use client";
/** Push and email campaigns (staff draft, admin sends) and agent news. Capped per customer per week. */
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { dateTime } from "@/lib/format";
import { Card, Field, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
const SEGMENTS: { label: string; value: Record<string, unknown> }[] = [
  { label: "Everyone (app users + whole mailing list)", value: {} },
  { label: "Customers only", value: { audience: "customers" } },
  { label: "Owners of SPH / NexGen printers", value: { models: ["SPH", "X1", "X1_LITE", "A1"] } },
  { label: "Owners of U2 series printers", value: { models: ["U2_PROS"] } },
  { label: "Owners with a printer out of warranty", value: { outOfWarranty: true } },
  { label: "Agents and distributors", value: { audience: "agents" } },
];

export default function CampaignsPage() {
  const list = useAdmin<any[]>("/campaigns");
  const [f, setF] = useState({ title: "", text: "", link: "", segment: 0, push: true, email: false, scheduleAt: "" });
  const [news, setNews] = useState({ title: "", body: "", link: "" });
  const create = useAdminAction(() => admin.post("/campaigns", { title: f.title, text: f.text, link: f.link || undefined, segment: SEGMENTS[f.segment]!.value, channels: [f.push && "push", f.email && "email"].filter(Boolean), scheduleAt: f.scheduleAt || undefined }));
  const send = useAdminAction((id: string) => admin.post(`/campaigns/${id}/send`));
  const post = useAdminAction(() => admin.post("/agent-news", { ...news, link: news.link || undefined, publish: true }));
  return (
    <>
      <Head title="Campaigns & agent news" sub="Marketing pushes are capped per customer per week and respect each person's opt-out." />
      <Problem error={list.error ?? create.error ?? send.error ?? post.error} />
      <div className="grid2">
        <Card title="New campaign">
          <div style={{ display: "grid", gap: 10 }}>
            <Field label="Title (short)"><input maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Register your U2 — get 12 months' warranty" /></Field>
            <Field label="Message"><textarea maxLength={240} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
            <Field label="Opens (optional)"><input value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="inkjetprint://printers/register" /></Field>
            <Field label="Who">
              <select value={f.segment} onChange={(e) => setF({ ...f, segment: Number(e.target.value) })}>{SEGMENTS.map((s, i) => <option key={s.label} value={i}>{s.label}</option>)}</select>
            </Field>
            <div className="row">
              <label className="check"><input type="checkbox" checked={f.push} onChange={(e) => setF({ ...f, push: e.target.checked })} /> Push</label>
              <label className="check"><input type="checkbox" checked={f.email} onChange={(e) => setF({ ...f, email: e.target.checked })} /> Email</label>
            </div>
            <Field label="Schedule (optional)"><input type="datetime-local" value={f.scheduleAt} onChange={(e) => setF({ ...f, scheduleAt: e.target.value })} /></Field>
            <button className="btn primary" disabled={!f.title || !f.text || create.isPending} onClick={() => create.mutate(undefined, { onSuccess: () => setF({ ...f, title: "", text: "", link: "" }) })}>Save draft</button>
          </div>
        </Card>
        <Card title="Agent news">
          <div style={{ display: "grid", gap: 10 }}>
            <Field label="Title"><input value={news.title} onChange={(e) => setNews({ ...news, title: e.target.value })} /></Field>
            <Field label="Body"><textarea value={news.body} onChange={(e) => setNews({ ...news, body: e.target.value })} /></Field>
            <Field label="Link (optional)"><input value={news.link} onChange={(e) => setNews({ ...news, link: e.target.value })} /></Field>
            <button className="btn primary" disabled={!news.title || !news.body || post.isPending} onClick={() => post.mutate(undefined, { onSuccess: () => setNews({ title: "", body: "", link: "" }) })}>Publish to agents</button>
          </div>
        </Card>
      </div>
      <Card title="Campaigns">
        <Table
          rows={list.data}
          empty="No campaigns yet."
          cols={[
            { key: "t", label: "Campaign", render: (c) => <><b>{c.title}</b><div className="small">{c.text}</div></> },
            { key: "c", label: "Channels", render: (c) => (c.channels ?? []).join(", ") },
            { key: "s", label: "Status", render: (c) => <Pill value={c.status} /> },
            { key: "w", label: "When", render: (c) => dateTime(c.scheduleAt ?? c.createdAt) },
            { key: "x", label: "", render: (c) => (c.status === "draft" || c.status === "scheduled" ? <button className="btn sm primary" onClick={() => confirm(`Send "${c.title}" now?`) && send.mutate(c.id)}>Send now</button> : null) },
          ]}
        />
      </Card>
    </>
  );
}
