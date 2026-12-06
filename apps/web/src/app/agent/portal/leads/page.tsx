"use client";
/** Register and track leads. Protection starts only when INKJETPRINT accepts a lead. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

const EMPTY = { businessName: "", abn: "", contactName: "", email: "", phone: "", industry: "", need: "" };

export default function AgentLeadsPage() {
  const qc = useQueryClient();
  const leads = useQuery({ queryKey: ["agent-leads"], queryFn: () => api.agents.leads() });
  const [f, setF] = useState(EMPTY);
  const [message, setMessage] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));

  const add = useMutation({
    mutationFn: () =>
      api.agents.addLead({
        businessName: f.businessName.trim(),
        abn: f.abn.trim() || undefined,
        contactName: f.contactName.trim() || undefined,
        email: f.email.trim() || undefined,
        phone: f.phone.trim() || undefined,
        industry: f.industry.trim() || undefined,
        need: f.need.trim() || undefined,
        source: "agent",
      }),
    onSuccess: (r) => {
      setMessage(r.message);
      setF(EMPTY);
      void qc.invalidateQueries({ queryKey: ["agent-leads"] });
      void qc.invalidateQueries({ queryKey: ["agent-dashboard"] });
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    add.mutate();
  }

  return (
    <>
      <PortalHead title="Leads" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Register a business you are introducing. Once INKJETPRINT accepts the lead it's protected for the period in your agreement." />
      <div style={{ display: "grid", gap: 16 }}>
        <Card title="Add a lead">
          <form className="portal-form" onSubmit={submit}>
            <Field label="Business name"><input value={f.businessName} onChange={set("businessName")} required minLength={2} /></Field>
            <Field label="ABN (recommended)" hint="Helps us spot duplicates and link the business when it signs up."><input inputMode="numeric" value={f.abn} onChange={set("abn")} /></Field>
            <div className="grid2">
              <Field label="Contact name"><input value={f.contactName} onChange={set("contactName")} /></Field>
              <Field label="Industry"><input value={f.industry} onChange={set("industry")} placeholder="e.g. Food, beverage, packaging" /></Field>
              <Field label="Contact email"><input type="email" value={f.email} onChange={set("email")} /></Field>
              <Field label="Contact phone"><input type="tel" value={f.phone} onChange={set("phone")} /></Field>
            </div>
            <Field label="What do they need?"><textarea value={f.need} onChange={set("need")} /></Field>
            <Problem error={add.error} />
            {message && <div className="note">{message}</div>}
            <div><button className="btn primary" disabled={add.isPending}>{add.isPending ? "Registering…" : "Register lead"}</button></div>
          </form>
        </Card>

        <Card title="Your leads">
          <Table
            rows={leads.data}
            empty="No leads yet."
            cols={[
              { key: "b", label: "Business", render: (l) => <><b>{l.businessName}</b>{l.abn && <div className="small muted">ABN {l.abn}</div>}</> },
              { key: "c", label: "Contact", render: (l) => <>{l.contactName ?? "—"}<div className="small muted">{[l.email, l.phone].filter(Boolean).join(" · ")}</div></> },
              { key: "i", label: "Industry", render: (l) => l.industry ?? "—" },
              { key: "src", label: "Source", render: (l) => label(l.source) },
              { key: "s", label: "Status", render: (l) => <Pill value={l.status} /> },
              { key: "p", label: "Protected until", render: (l) => (l.protectedUntil ? date(l.protectedUntil) : "—") },
              { key: "d", label: "Added", render: (l) => date(l.createdAt) },
            ]}
          />
          <Problem error={leads.error} />
        </Card>
      </div>
    </>
  );
}
