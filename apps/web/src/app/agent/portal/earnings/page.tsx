"use client";
/** Earnings and payout requests. Requesting a payout never moves money — INKJETPRINT reviews and pays approved requests. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { aud, date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

export default function EarningsPage() {
  const qc = useQueryClient();
  const e = useQuery({ queryKey: ["agent-earnings"], queryFn: () => api.agents.earnings() });
  const [amount, setAmount] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [requested, setRequested] = useState<number | null>(null);

  const min = e.data?.minPayoutCents ?? 10_000;
  const eligible = e.data?.eligibleCents ?? 0;

  const request = useMutation({
    mutationFn: (cents: number) => api.agents.requestPayout(cents),
    onSuccess: (r) => {
      setRequested(r.amountCents);
      setAmount("");
      void qc.invalidateQueries({ queryKey: ["agent-earnings"] });
      void qc.invalidateQueries({ queryKey: ["agent-dashboard"] });
    },
  });

  function submit(ev: FormEvent) {
    ev.preventDefault();
    setLocalError(null);
    setRequested(null);
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) return setLocalError("Enter an amount in dollars.");
    if (cents < min) return setLocalError(`The minimum payout is ${aud(min)}.`);
    if (cents > eligible) return setLocalError("That's more than your eligible balance.");
    request.mutate(cents);
  }

  return (
    <>
      <PortalHead title="Earnings" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Commission you can ask to be paid out. We review each request before anything is paid. No bank details are collected here." />
      <Problem error={e.error} />
      {e.isLoading && <p className="muted">Loading…</p>}
      {e.data && (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="portal-stats">
            <div className="stat"><b>{aud(eligible)}</b><span>Eligible to request now</span></div>
            <div className="stat"><b>{aud(min)}</b><span>Minimum payout</span></div>
          </div>

          <Card title="Request a payout">
            <form className="portal-form" onSubmit={submit}>
              <Field label="Amount (AUD)" hint={eligible < min ? `You need at least ${aud(min)} eligible before you can request a payout.` : `Between ${aud(min)} and ${aud(eligible)}.`}>
                <input inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} placeholder={(min / 100).toFixed(2)} required />
              </Field>
              <Problem error={localError ? new Error(localError) : request.error} />
              {requested != null && !request.isPending && <div className="note">Payout request for {aud(requested)} sent. It&apos;s pending review — no money has been sent yet.</div>}
              <div><button className="btn primary" disabled={request.isPending || eligible < min}>{request.isPending ? "Sending…" : "Request payout"}</button></div>
            </form>
          </Card>

          <Card title="Payout requests">
            <Table
              rows={e.data.payouts}
              empty="No payout requests yet."
              cols={[
                { key: "d", label: "Requested", render: (p) => date(p.createdAt) },
                { key: "s", label: "Status", render: (p) => <Pill value={p.status} /> },
                { key: "n", label: "Note", render: (p) => p.rejectReason ?? (p.paidAt ? `Paid ${date(p.paidAt)}` : "—") },
                { key: "a", label: "Amount", num: true, render: (p) => aud(p.amountCents) },
              ]}
            />
          </Card>

          <Card title="Commission ledger">
            <Table
              rows={e.data.entries}
              empty="No commission entries yet."
              cols={[
                { key: "d", label: "Created", render: (r) => date(r.createdAt) },
                { key: "m", label: "Statement month", render: (r) => r.statementMonth ?? "—" },
                { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
                { key: "p", label: "Payable from", render: (r) => (r.payableFrom ? date(r.payableFrom) : "—") },
                { key: "a", label: "Commission", num: true, render: (r) => aud(r.amountCents) },
              ]}
            />
            <p className="small muted" style={{ marginBottom: 0 }}>Only payable or approved commission counts toward your eligible balance.</p>
          </Card>
        </div>
      )}
    </>
  );
}
