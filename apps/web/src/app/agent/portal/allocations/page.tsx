"use client";
/** Consumables allocations (v3.1): nominate a customer, then ask for a discount on an approved allocation. INKJETPRINT staff decide both. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

export default function AllocationsPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["agent-allocations"], queryFn: () => api.agents.allocations() });
  const approved = (list.data ?? []).filter((a) => a.status === "approved");

  const [businessName, setBusinessName] = useState("");
  const [abn, setAbn] = useState("");
  const nominate = useMutation({
    mutationFn: () => api.agents.nominateAllocation({ businessName: businessName.trim(), abn: abn.trim() || undefined }),
    onSuccess: () => {
      setBusinessName("");
      setAbn("");
      void qc.invalidateQueries({ queryKey: ["agent-allocations"] });
    },
  });

  const [allocationId, setAllocationId] = useState("");
  const [percent, setPercent] = useState("");
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const discount = useMutation({
    mutationFn: () => api.agents.requestDiscount({ allocationId, requestedBps: Math.round(Number(percent) * 100), reason: reason.trim() }),
    onSuccess: () => {
      setSent(true);
      setPercent("");
      setReason("");
    },
  });
  const pct = Number(percent);
  const pctOk = percent.trim() !== "" && Number.isFinite(pct) && pct >= 0.01 && pct <= 50;

  function submitNominate(e: FormEvent) {
    e.preventDefault();
    nominate.mutate();
  }
  function submitDiscount(e: FormEvent) {
    e.preventDefault();
    setSent(false);
    discount.mutate();
  }

  return (
    <>
      <PortalHead title="Allocations" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Nominate customers you look after for consumables. Only approved allocations can earn a consumables credit or ask for a discount." />
      <div style={{ display: "grid", gap: 16 }}>
        <Card title="Your allocations">
          <Table
            rows={list.data}
            empty="No allocations yet. Nominate a customer below."
            cols={[
              { key: "b", label: "Customer", render: (a) => <><b>{a.businessName}</b>{a.abn && <div className="small muted">ABN {a.abn}</div>}</> },
              { key: "s", label: "Status", render: (a) => <Pill value={a.status} /> },
              { key: "n", label: "Note", render: (a) => a.reviewNote ?? "—" },
              { key: "d", label: "Nominated", render: (a) => date(a.createdAt) },
              { key: "r", label: "Decided", render: (a) => (a.reviewedAt ? date(a.reviewedAt) : "—") },
            ]}
          />
          <Problem error={list.error} />
        </Card>

        <div className="grid2">
          <Card title="Nominate a customer">
            <form className="portal-form" onSubmit={submitNominate}>
              <Field label="Business name"><input value={businessName} onChange={(e) => setBusinessName(e.target.value)} required minLength={2} /></Field>
              <Field label="ABN (recommended)"><input inputMode="numeric" value={abn} onChange={(e) => setAbn(e.target.value)} /></Field>
              <Problem error={nominate.error} />
              {nominate.isSuccess && <div className="note">Nominated. INKJETPRINT will review it — the status shows above.</div>}
              <div><button className="btn primary" disabled={nominate.isPending}>{nominate.isPending ? "Sending…" : "Nominate"}</button></div>
            </form>
          </Card>

          <Card title="Request a consumables discount">
            {approved.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>You need an approved allocation first.</p>
            ) : (
              <form className="portal-form" onSubmit={submitDiscount}>
                <Field label="Allocation">
                  <select value={allocationId} onChange={(e) => setAllocationId(e.target.value)} required>
                    <option value="">Choose…</option>
                    {approved.map((a) => <option key={a.id} value={a.id}>{a.businessName}</option>)}
                  </select>
                </Field>
                <Field label="Discount requested (%)" hint="Up to 50%. INKJETPRINT decides — nothing changes until it's approved.">
                  <input inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} placeholder="e.g. 10" required />
                </Field>
                <Field label="Reason"><textarea value={reason} onChange={(e) => setReason(e.target.value)} required minLength={2} /></Field>
                <Problem error={discount.error} />
                {sent && <div className="note">Request sent for review.</div>}
                <div><button className="btn primary" disabled={discount.isPending || !allocationId || !pctOk}>{discount.isPending ? "Sending…" : "Send request"}</button></div>
              </form>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
