"use client";
/**
 * Referral queue (v3.3 4.3). Staff run the checks, then qualify, reject or change type.
 * Paid stages move automatically from the Xero webhook (H10); moving one by hand needs a reason.
 * Contact details are shown only when the referred business may be contacted (H6).
 */
import { useState } from "react";
import { REFERRAL_STAGE_LABELS } from "@ijp/api-client";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { date } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

type Referral = {
  id: string; code: string; type: "A" | "B" | "C"; businessName: string; contactName: string | null; email: string | null; phone: string | null; abn: string | null;
  note: string | null; stage: string; referrer: string; mayContact: boolean; createdAt: string; rejectedReason: string | null;
};
type Checks = { canQualify: boolean; blocks: string[]; warnings: string[]; routeToAgentId?: string | null };

const NEXT: Record<string, string[]> = {
  A: ["qualified", "quote_sent", "first_paid_order", "rejected"],
  B: ["qualified", "quote_sent", "first_paid_order", "rejected"],
  C: ["qualified", "agent_approved", "agent_paid_sale", "rejected"],
};

export default function AdminReferralsPage() {
  const [stage, setStage] = useState("submitted");
  const list = useAdmin<{ referrals: Referral[] }>(`/v33/referrals${stage ? `?stage=${stage}` : ""}`);
  const [open, setOpen] = useState<Referral | null>(null);
  const checks = useAdmin<Checks>(`/v33/referrals/${open?.id}/checks`, Boolean(open));
  const [reason, setReason] = useState("");
  const [coding, setCoding] = useState(false);
  const move = useAdminAction((to: string) => admin.post(`/v33/referrals/${open!.id}/stage`, { to, reason: reason.trim() || undefined, codingOrMarkingSupplier: coding || undefined }));
  const retype = useAdminAction((type: string) => admin.post(`/v33/referrals/${open!.id}/type`, { type }));

  return (
    <>
      <Head title="Referrals" sub="Check each referral before it earns anything. Coding and marking suppliers can't be referred.">
        <select aria-label="Filter by stage" value={stage} onChange={(e) => { setStage(e.target.value); setOpen(null); }}>
          <option value="">All</option>
          {Object.entries(REFERRAL_STAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Head>
      <Problem error={list.error} />
      <Card>
        <Table rows={list.data?.referrals} empty="No referrals at this stage." onRow={(r) => { setOpen(r); setReason(""); setCoding(false); }} cols={[
          { key: "code", label: "Ref", render: (r) => r.code },
          { key: "biz", label: "Business", render: (r) => r.businessName },
          { key: "type", label: "Type", render: (r) => r.type },
          { key: "by", label: "Referred by", render: (r) => r.referrer },
          { key: "stage", label: "Stage", render: (r) => <Pill value={r.stage === "rejected" ? "rejected" : "pending"}>{REFERRAL_STAGE_LABELS[r.stage] ?? r.stage}</Pill> },
          { key: "contact", label: "Contact OK", render: (r) => (r.mayContact ? "Yes" : "No") },
          { key: "date", label: "Sent", render: (r) => date(r.createdAt) },
        ]} />
      </Card>

      {open && (
        <Card title={`${open.code} · ${open.businessName}`} right={<button className="btn" onClick={() => setOpen(null)}>Close</button>}>
          <p className="small">Type {open.type} · referred by {open.referrer} · {REFERRAL_STAGE_LABELS[open.stage] ?? open.stage}</p>
          {open.mayContact ? (
            <p className="small">{open.contactName ?? "—"} · {open.email ?? "no email"} · {open.phone ?? "no phone"} · ABN {open.abn ?? "—"}</p>
          ) : (
            <div className="note">They haven&apos;t agreed to be contacted. Don&apos;t call or email them — wait for them to sign up through the referrer&apos;s link.</div>
          )}
          {open.note && <p className="small muted">“{open.note}”</p>}

          <h3>Checks</h3>
          <Problem error={checks.error} />
          {checks.data ? (
            <>
              {checks.data.blocks.map((b) => <div key={b} className="err" style={{ margin: "4px 0" }}>{b}</div>)}
              {checks.data.warnings.map((w) => <div key={w} className="note" style={{ margin: "4px 0" }}>{w}</div>)}
              {!checks.data.blocks.length && !checks.data.warnings.length && <p className="small muted">No problems found.</p>}
            </>
          ) : <p className="muted small">Running checks…</p>}

          <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 40 }}>
            <input type="checkbox" checked={coding} onChange={(e) => setCoding(e.target.checked)} /> This is a coding or marking supplier
          </label>
          <label className="field">Reason (needed to reject or to move a paid stage by hand)
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </label>
          <Problem error={move.error ?? retype.error} />
          <div className="row">
            {(NEXT[open.type] ?? []).map((to) => (
              <button key={to} className={`btn${to === "qualified" ? " primary" : ""}`} disabled={move.isPending || (to === "qualified" && checks.data?.canQualify === false)} onClick={() => move.mutate(to, { onSuccess: () => setOpen(null) })}>
                {to === "rejected" ? "Reject" : `Move to: ${REFERRAL_STAGE_LABELS[to] ?? to}`}
              </button>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <span className="small muted">Change type:</span>
            {(["A", "B", "C"] as const).filter((x) => x !== open.type).map((x) => (
              <button key={x} className="btn" disabled={retype.isPending} onClick={() => retype.mutate(x, { onSuccess: () => setOpen(null) })}>Type {x}</button>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
