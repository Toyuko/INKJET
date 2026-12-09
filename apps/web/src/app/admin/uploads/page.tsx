"use client";
/** Upload queue (v3.3 section 9). H7: only a person rejects, and a rejection always has a reason the customer sees. */
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { dateTime, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

type Upload = { id: string; type: string; purpose: string; link: string | null; fileKey: string | null; decision: string; reason: string | null; route: string; autoCheckResult: { passed: boolean; problems: string[] } | null; createdAt: string };

export default function AdminUploadsPage() {
  const [decision, setDecision] = useState<"pending" | "approved" | "rejected">("pending");
  const list = useAdmin<{ uploads: Upload[] }>(`/v33/uploads?decision=${decision}`);
  const [open, setOpen] = useState<Upload | null>(null);
  const [reason, setReason] = useState("");
  const decide = useAdminAction((d: "approved" | "rejected") => admin.post(`/v33/uploads/${open!.id}/decision`, { decision: d, reason: reason.trim() || undefined }));

  return (
    <>
      <Head title="Uploads" sub="Videos, photos and post links from customers. Approving a reward video fires its reward rule.">
        <select aria-label="Filter by decision" value={decision} onChange={(e) => { setDecision(e.target.value as typeof decision); setOpen(null); }}>
          <option value="pending">Waiting</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </Head>
      <Problem error={list.error} />
      <Card>
        <Table rows={list.data?.uploads} empty="Nothing waiting." onRow={(u) => { setOpen(u); setReason(""); }} cols={[
          { key: "type", label: "Type", render: (u) => label(u.type) },
          { key: "purpose", label: "For", render: (u) => label(u.purpose) },
          { key: "route", label: "Route", render: (u) => label(u.route) },
          { key: "flags", label: "Auto-check", render: (u) => (u.autoCheckResult?.problems.length ? u.autoCheckResult.problems.join("; ") : "OK") },
          { key: "decision", label: "Decision", render: (u) => <Pill value={u.decision} /> },
          { key: "at", label: "Sent", render: (u) => dateTime(u.createdAt) },
        ]} />
      </Card>
      {open && (
        <Card title={`${label(open.type)} · ${label(open.purpose)}`} right={<button className="btn" onClick={() => setOpen(null)}>Close</button>}>
          {open.link && <p><a href={open.link} target="_blank" rel="noopener noreferrer nofollow">Open the link</a></p>}
          {open.fileKey && <p className="small muted">File: {open.fileKey}</p>}
          {open.reason && <p className="small">Reason given: {open.reason}</p>}
          {open.decision === "pending" && (
            <>
              <label className="field">Reason (required to reject — the customer sees it)
                <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
              </label>
              <Problem error={decide.error} />
              <div className="row">
                <button className="btn primary" disabled={decide.isPending} onClick={() => decide.mutate("approved", { onSuccess: () => setOpen(null) })}>Approve</button>
                <button className="btn" disabled={decide.isPending || reason.trim().length < 3} onClick={() => decide.mutate("rejected", { onSuccess: () => setOpen(null) })}>Reject</button>
              </div>
            </>
          )}
        </Card>
      )}
    </>
  );
}
