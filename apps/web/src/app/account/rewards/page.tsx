"use client";
/**
 * Rewards + Refer a business (v3.3 sections 4 and 7). Points and percentages only — no prices (H2).
 * Referrals need the Rewards & Referrals terms; a 428 terms_required opens the acceptance box.
 */
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isTermsRequired, REFERRAL_STAGE_LABELS, WAYS_TO_EARN_LABELS, type V33ReferralInput } from "@ijp/api-client";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

const EARN_LINKS: Record<string, string> = {
  register_printers: "/account/printers",
  add_line_machines: "/account/printers",
  refer_business: "#refer",
  refer_supplier: "#refer",
  introduce_seller: "#refer",
  upload_video: "inkjetprint://video-upload",
  list_old_equipment: "inkjetprint://trade-in",
};

const TYPES = [
  { value: "A", label: "A business that could use our printers" },
  { value: "B", label: "One of my suppliers" },
  { value: "C", label: "Someone who could sell for INKJETPRINT" },
] as const;

const EMPTY = { businessName: "", contactName: "", email: "", phone: "", abn: "", note: "" };

function TermsBox({ set, onAccepted, onClose }: { set: string; onAccepted: () => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const terms = useQuery({ queryKey: ["v33-terms"], queryFn: () => api.v33.terms() });
  const current = terms.data?.terms.find((x) => x.set === set);
  const accept = useMutation({ mutationFn: () => api.v33.acceptTerms({ set, version: current!.version, name: name.trim(), device: "website" }), onSuccess: onAccepted });
  return (
    <div className="card" role="dialog" aria-modal="false" aria-labelledby="terms-title" style={{ borderColor: "var(--green, #78BE20)" }}>
      <h2 id="terms-title" style={{ marginTop: 0 }}>{current?.label ?? "Terms"}</h2>
      {terms.isLoading && <p className="muted">Loading…</p>}
      {!terms.isLoading && !current && <p className="muted">These terms aren&apos;t published yet. Please try again later.</p>}
      {current && (
        <>
          <p className="small muted">Version {current.version}</p>
          <div style={{ maxHeight: 280, overflow: "auto", whiteSpace: "pre-wrap", border: "1px solid #e2e2e2", borderRadius: 8, padding: 12 }}>{current.text}</div>
          <Field label="Your full name"><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
          <Problem error={accept.error} />
          <div className="row">
            <button className="btn primary" disabled={name.trim().length < 2 || accept.isPending} onClick={() => accept.mutate()}>I accept</button>
            <button className="btn" onClick={onClose}>Not now</button>
          </div>
        </>
      )}
    </div>
  );
}

export default function AccountRewardsPage() {
  const { ready } = useMe("/account/rewards");
  const qc = useQueryClient();
  const rewards = useQuery({ queryKey: ["v33-rewards"], queryFn: () => api.v33.rewards(), enabled: ready });
  const refs = useQuery({ queryKey: ["v33-referrals"], queryFn: () => api.v33.referrals(), enabled: ready });
  const [type, setType] = useState<"A" | "B" | "C">("A");
  const [f, setF] = useState(EMPTY);
  const [consent, setConsent] = useState(false);
  const [gate, setGate] = useState(false);
  const [done, setDone] = useState<{ message: string; shareLink: string | null } | null>(null);

  const pick = useMutation({
    mutationFn: (v: { claimId: string; index: number }) => api.v33.chooseReward(v.claimId, v.index),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["v33-rewards"] }),
  });
  const send = useMutation({
    mutationFn: () => {
      const b: V33ReferralInput = { type, businessName: f.businessName.trim(), contactConsent: consent };
      if (f.contactName.trim()) b.contactName = f.contactName.trim();
      if (f.email.trim()) b.email = f.email.trim();
      if (f.phone.trim()) b.phone = f.phone.trim();
      if (f.abn.trim()) b.abn = f.abn.trim();
      if (f.note.trim()) b.note = f.note.trim();
      return api.v33.refer(b);
    },
    onError: (e) => { if (isTermsRequired(e)) setGate(true); },
    onSuccess: (r) => {
      setDone({ message: r.message, shareLink: r.shareLink });
      setF(EMPTY);
      setConsent(false);
      void qc.invalidateQueries({ queryKey: ["v33-referrals"] });
      void qc.invalidateQueries({ queryKey: ["v33-rewards"] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setDone(null);
    send.mutate();
  }

  const w = rewards.data;
  const canSend = f.businessName.trim().length >= 2 && Boolean(f.email.trim() || f.phone.trim());

  return (
    <>
      <PortalHead title="Rewards" sub="Points, vouchers and referrals for your business." />
      <Problem error={rewards.error} />
      {w && (
        <div className="grid2">
          <Card title="Points">
            <p style={{ fontSize: 36, fontWeight: 800, margin: "4px 0" }}>{w.wallet.points.toLocaleString("en-AU")}</p>
            {w.wallet.pendingPoints > 0 && <p className="small muted">{w.wallet.pendingPoints.toLocaleString("en-AU")} more points unlock when the invoice is paid.</p>}
            {w.wallet.expiringSoon.map((e) => <p key={e.on} className="small">{e.points.toLocaleString("en-AU")} points expire {date(e.on)}</p>)}
            <p className="small muted">Use points on your next quote.{w.canSpend ? "" : " Only someone who can accept quotes can use them."}</p>
            {w.partnerRate && <p><Pill value={w.partnerRate.status}>Partner Rate {w.partnerRate.percent}% · {w.partnerRate.status}</Pill></p>}
          </Card>
          <Card title="Ways to earn">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {w.waysToEarn.map((x) => (
                <li key={x.key} style={{ minHeight: 32 }}>
                  <a href={EARN_LINKS[x.key] ?? "#"}>{WAYS_TO_EARN_LABELS[x.key] ?? x.key}</a>
                  {x.done > 0 && <span className="small muted"> · {x.done} done</span>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {w?.choices.map((ch) => (
        <Card key={ch.id} title={`${ch.reward} — pick your reward`}>
          {!w.canChoose && <p className="small muted">Ask the account owner or purchaser to choose.</p>}
          <div className="row">
            {ch.options.map((o) => (
              <button key={o.index} className="btn" disabled={!w.canChoose || pick.isPending} onClick={() => { if (confirm(`Choose: ${o.label}?`)) pick.mutate({ claimId: ch.id, index: o.index }); }}>{o.label}</button>
            ))}
          </div>
        </Card>
      ))}
      <Problem error={pick.error} />

      {w && w.vouchers.length > 0 && (
        <Card title="Vouchers">
          <Table rows={w.vouchers} cols={[
            { key: "what", label: "Voucher", render: (v) => `${v.percent ? `${Math.round(v.percent * 100)}% off` : "Voucher"}${v.maxCartridges ? ` up to ${v.maxCartridges} cartridges` : ""}` },
            { key: "code", label: "Code", render: (v) => v.code ?? "—" },
            { key: "exp", label: "Expires", render: (v) => date(v.expiresAt) },
          ]} />
        </Card>
      )}

      {w?.season && <div className="note" style={{ margin: "12px 0" }}><strong>{w.season.name}</strong> — ends {date(w.season.endsAt)}</div>}
      {w?.offers.map((o) => (
        <Card key={o.id} title={o.name} right={<span className="small muted">Ends {date(o.endsAt)}</span>}>
          {o.shortDescription && <p>{o.shortDescription}</p>}
          {o.fullTerms && <details><summary>Terms</summary><p className="small" style={{ whiteSpace: "pre-wrap" }}>{o.fullTerms}</p></details>}
        </Card>
      ))}

      <div id="refer" />
      <Card title="Refer a business">
        {gate ? (
          <TermsBox set="rewards_referrals" onClose={() => setGate(false)} onAccepted={() => { setGate(false); send.mutate(); }} />
        ) : (
          <form onSubmit={onSubmit}>
            <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
              <legend className="small muted">Who are you referring?</legend>
              {TYPES.map((t) => (
                <label key={t.value} style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 36 }}>
                  <input type="radio" name="type" value={t.value} checked={type === t.value} onChange={() => setType(t.value)} /> {t.label}
                </label>
              ))}
            </fieldset>
            {type === "C" && w && <p className="small muted">Sellers are approved by INKJETPRINT first. Once their first sale is paid you can earn a Partner Rate of {w.programme.partnerRatePercent}% off your own consumables while they stay active. No income is promised.</p>}
            <div className="grid2">
              <Field label="Business name"><input required value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} /></Field>
              <Field label="Contact name"><input value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></Field>
              <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
              <Field label="Phone" hint="Phone or email is needed."><input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
              <Field label="ABN (if you know it)"><input inputMode="numeric" value={f.abn} onChange={(e) => setF({ ...f, abn: e.target.value })} /></Field>
            </div>
            <Field label="Anything we should know?"><textarea rows={3} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
            <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> They&apos;ve agreed to INKJETPRINT contacting them
            </label>
            {!consent && <p className="small muted">Without their OK we won&apos;t contact them. You&apos;ll get your link to send them instead.</p>}
            <Problem error={send.error && !isTermsRequired(send.error) ? send.error : null} />
            <button className="btn primary" type="submit" disabled={!canSend || send.isPending}>Send referral</button>
          </form>
        )}
        {done && (
          <div className="note" role="status" style={{ marginTop: 12 }}>
            {done.message}
            {done.shareLink && <> Send them your link: <a href={done.shareLink}>{done.shareLink}</a></>}
          </div>
        )}
        {w?.referralLink && !done && <p className="small muted" style={{ marginTop: 12 }}>Your referral link: <a href={w.referralLink.url}>{w.referralLink.url}</a></p>}
      </Card>

      <Card title="Your referrals">
        <Table rows={refs.data?.referrals} empty="No referrals yet." cols={[
          { key: "biz", label: "Business", render: (r) => r.businessName },
          { key: "type", label: "Type", render: (r) => r.type },
          { key: "stage", label: "Stage", render: (r) => <Pill value={r.stage === "rejected" ? "rejected" : r.stage === "submitted" ? "pending" : "active"}>{REFERRAL_STAGE_LABELS[r.stage] ?? r.stage}</Pill> },
          { key: "date", label: "Sent", render: (r) => date(r.createdAt) },
        ]} />
      </Card>
      {w && <p className="small muted">Points expire {w.programme.pointsExpiryMonths} months after they&apos;re earned, oldest first. Up to {w.programme.qualifiedMaxPerSeason} qualified referrals earn rewards each season. Rewards belong to the business, have no cash value and are reversed if an order is refunded. <Link href="/terms">Terms</Link></p>}
    </>
  );
}
