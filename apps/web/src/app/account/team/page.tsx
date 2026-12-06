"use client";
/** Business members and invites. Only an owner can change roles or invite — the API enforces it. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { aud, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem } from "@/components/ui";

type Role = "owner" | "purchaser" | "operator";
const INVITE_ROLES: { value: Role; label: string; hint: string }[] = [
  { value: "operator", label: "Operator", hint: "Runs the line: support, care guide, Console. No prices by default." },
  { value: "purchaser", label: "Purchaser", hint: "Requests quotes and can accept and pay within their limit." },
  { value: "owner", label: "Owner", hint: "Full control of the business account, team and payment methods." },
];

export default function TeamPage() {
  const qc = useQueryClient();
  const { data: me, ready, isOwner, allow } = useMe("/account/team");
  const members = useQuery({ queryKey: ["members"], queryFn: () => api.business.members(), enabled: ready });
  const canManage = allow("manage_users");

  const update = useMutation({
    mutationFn: (v: { id: string; body: Record<string, unknown> }) => api.business.updateMember(v.id, v.body),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["members"] }),
  });

  const [role, setRole] = useState<Role>("operator");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [invite, setInvite] = useState<{ url: string; deepLink: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const create = useMutation({
    mutationFn: () => api.business.invite({ role, email: email.trim() || undefined, mobile: mobile.trim() || undefined }),
    onSuccess: (r) => {
      setInvite(r);
      setCopied(false);
      setEmail("");
      setMobile("");
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate();
  }

  return (
    <>
      <PortalHead title="Team" back={{ href: "/account", label: "Account" }} sub="Who can use this business account and what they can see and do." />
      {!ready ? (
        <div className="note">Team tools are available once your business account is approved.</div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {!canManage && <div className="note">Only the account owner can change roles, permissions or invite people. You can see who is on the team.</div>}
          <Card title="Members">
            {!members.data ? (
              <p className="muted">Loading…</p>
            ) : (
              <div className="scroll">
                <table className="list">
                  <thead>
                    <tr>
                      <th>Person</th><th>Role</th><th>Prices</th><th>Can pay</th><th>Pay limit</th><th>Approves requests</th><th>Controls printers</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {members.data.map((m) => {
                      const self = m.email.toLowerCase() === me?.user.email.toLowerCase();
                      const locked = !canManage || self || update.isPending;
                      return (
                        <tr key={m.id}>
                          <td><b>{m.name}</b>{self && <> <span className="pill">You</span></>}<div className="small muted">{m.email}</div></td>
                          <td>
                            {canManage && !self ? (
                              <select value={m.role} disabled={locked} onChange={(e) => update.mutate({ id: m.id, body: { role: e.target.value } })}>
                                {INVITE_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                              </select>
                            ) : (
                              <Pill value={m.role}>{label(m.role)}</Pill>
                            )}
                          </td>
                          {(["pricePermission", "canPay"] as const).map((k) => (
                            <td key={k}>
                              <input type="checkbox" aria-label={`${m.name} ${k}`} checked={m[k]} disabled={locked} onChange={(e) => update.mutate({ id: m.id, body: { [k]: e.target.checked } })} />
                            </td>
                          ))}
                          <td>
                            {canManage && !self ? (
                              <input
                                key={`${m.id}-${m.payLimitCents}`}
                                type="number"
                                min={0}
                                step={1}
                                style={{ width: 90 }}
                                aria-label={`${m.name} pay limit in dollars`}
                                defaultValue={m.payLimitCents == null ? "" : m.payLimitCents / 100}
                                placeholder="No limit"
                                disabled={locked}
                                onBlur={(e) => {
                                  const raw = e.target.value.trim();
                                  const cents = raw === "" ? null : Math.round(Number(raw) * 100);
                                  if (cents !== m.payLimitCents && (cents === null || cents >= 0)) update.mutate({ id: m.id, body: { payLimitCents: cents } });
                                }}
                              />
                            ) : (
                              m.payLimitCents == null ? "None" : aud(m.payLimitCents)
                            )}
                          </td>
                          {(["canApproveRequests", "canControlPrinters"] as const).map((k) => (
                            <td key={k}>
                              <input type="checkbox" aria-label={`${m.name} ${k}`} checked={m[k]} disabled={locked} onChange={(e) => update.mutate({ id: m.id, body: { [k]: e.target.checked } })} />
                            </td>
                          ))}
                          <td>
                            {canManage && !self && (
                              <button
                                className="btn sm danger"
                                disabled={locked}
                                onClick={() => {
                                  if (window.confirm(`Remove ${m.name} from this business? They lose access straight away.`)) update.mutate({ id: m.id, body: { remove: true } });
                                }}
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Problem error={members.error ?? update.error} />
          </Card>

          {isOwner && (
            <Card title="Invite someone">
              <form className="portal-form" onSubmit={submit}>
                <Field label="Role" hint={INVITE_ROLES.find((r) => r.value === role)?.hint}>
                  <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    {INVITE_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </Field>
                <Field label="Their email (optional)">
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label="Their mobile (optional)">
                  <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                </Field>
                <Problem error={create.error} />
                <div><button className="btn primary" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create invite link"}</button></div>
              </form>
              {invite && (
                <div className="note" style={{ marginTop: 14 }}>
                  <b>Invite created.</b> It is valid for 14 days. We don&apos;t email it for you — send this link to the person:
                  <div className="portal-code mono" style={{ margin: "8px 0" }}>{invite.url}</div>
                  <div className="row">
                    <button
                      className="btn sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(invite.url);
                          setCopied(true);
                        } catch {
                          setCopied(false);
                        }
                      }}
                    >
                      {copied ? "Copied" : "Copy link"}
                    </button>
                    <a className="btn sm" href={invite.deepLink}>Open in the app</a>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </>
  );
}
