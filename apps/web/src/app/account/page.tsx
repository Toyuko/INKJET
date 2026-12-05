"use client";
/** Signed-in customer view on the web: quotes, printers, rewards, care guide, support and mailing list. Ordering and team chat live in the app. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CONTACT, deriveStatus, MAILING_CONSENT, STATUS_LABEL } from "@ijp/shared";
import { ApiError, api, authClient, setBusinessId } from "@/lib/api";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function Account() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });

  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);

  useEffect(() => {
    if (!me.isError) return;
    const status = me.error instanceof ApiError ? me.error.status : 0;
    if (status === 401 || status === 403) router.replace("/sign-in?next=/account");
  }, [me.isError, me.error, router]);

  const ready = !!me.data?.business?.approved;
  const canSeeMoney = !!me.data?.member && (me.data.member.role === "owner" || me.data.member.role === "purchaser" || me.data.member.role === "distributor" || me.data.member.role === "agent" || me.data.member.settings.pricePermission);
  const careDue = Boolean(me.data?.member && !me.data.member.careGuideAckAt);

  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => api.orders.list(), enabled: ready });
  const trials = useQuery({ queryKey: ["trials"], queryFn: () => api.trials.list(), enabled: ready });
  const rfqs = useQuery({ queryKey: ["rfqs"], queryFn: () => api.rfqs.list(), enabled: ready });
  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: ready });
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: ready });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: ready });
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get(), enabled: Boolean(me.data?.user) });
  const setMail = useMutation({
    mutationFn: (subscribed: boolean) => api.mailingList.set(subscribed, "website"),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["mailing-list"] }),
  });

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            {ready && <Link href="/account/support">Support</Link>}
            {ready && <Link href="/account/care-guide">Care guide</Link>}
            {me.data?.staff.isStaff && <Link href="/admin">Admin</Link>}
            <a className="hide-sm" href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
            <button className="btn sm" onClick={async () => (await authClient.signOut(), router.replace("/"))}>Sign out</button>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px" }}>
        <Problem error={me.error} />
        {me.isLoading && <p className="muted">Loading your account…</p>}
        {me.isError && !(me.error instanceof ApiError && (me.error.status === 401 || me.error.status === 403)) && (
          <div className="note" style={{ marginBottom: 16 }}>
            <b>Account services need the API.</b> This Vercel preview is serving the website only. Sign-in and account data will work after a staging API URL is set in <code>API_URL</code>.
          </div>
        )}
        <div className="row between" style={{ alignItems: "flex-start", marginBottom: 8 }}>
          <div>
            <h1 style={{ marginTop: 0, marginBottom: 6 }}>{me.data?.business?.name ?? "Your account"}</h1>
            {me.data?.user && (
              <p className="small muted" style={{ margin: 0 }}>
                {me.data.user.name} · {me.data.user.email}
                {me.data.member && <> · <Pill value={me.data.member.role}>{label(me.data.member.role)}</Pill></>}
                {me.data.business?.abn && <> · ABN {me.data.business.abn}</>}
              </p>
            )}
          </div>
          <div className="row">
            <a className="btn sm" href="inkjetprint://home">Open the app</a>
          </div>
        </div>

        {me.data && !me.data.business && (
          <Card title="Add your business">
            <p>Open the INKJETPRINT app and add your business with its ABN. We approve new businesses within one business day.</p>
            <div className="row" style={{ marginTop: 12 }}>
              <a className="btn primary" href="inkjetprint://onboarding">Continue in the app</a>
            </div>
          </Card>
        )}
        {me.data?.user && !me.data.user.emailVerified && (
          <div className="warn" style={{ marginBottom: 16 }}>
            <b>Verify your email</b>
            <p style={{ margin: "6px 0 10px" }}>Check your inbox for the INKJETPRINT link. Business registration and quotes stay locked until your email is verified.</p>
            <Link className="btn primary" href="/verify-email">Email verification help</Link>
          </div>
        )}

        {me.data?.business && !me.data.business.approved && (
          <div className="note">Thanks — we're checking your account. You'll get a notification when it's approved. Questions? {CONTACT.supportPhone}</div>
        )}

        {careDue ? (
          <div className="warn" style={{ marginBottom: 16 }}>
            <b>Read the Cartridge Care Guide</b>
            <p style={{ margin: "6px 0 10px" }}>Operators on the line need this before the first cartridge claim. No alcohol on the printhead — ANSER wiper cloths only.</p>
            <Link className="btn primary" href="/account/care-guide">Open care guide</Link>
          </div>
        ) : null}

        {ready && (
          <div style={{ display: "grid", gap: 16 }}>
            <div className="note">
              Order ink, request quotes and manage your team in the INKJETPRINT app. This page shows your quotes, registered printers and loyalty progress.
            </div>

            <Card
              title="Support"
              right={<Link className="btn sm primary" href="/account/support/new">New request</Link>}
            >
              <p className="muted" style={{ marginTop: 0 }}>
                Report a cartridge or printer problem, or open your tickets. Line stopped? Call {CONTACT.supportPhone}.
              </p>
              <div className="row" style={{ gap: 8 }}>
                <Link className="btn" href="/account/support">My tickets</Link>
                <Link className="btn" href="/account/care-guide">Care guide</Link>
              </div>
            </Card>

            <Card title="Offers and updates">
              <label className="check">
                <input
                  type="checkbox"
                  checked={mail.data?.subscribed ?? false}
                  disabled={setMail.isPending || mail.isLoading}
                  onChange={(e) => setMail.mutate(e.target.checked)}
                />
                {mail.data?.consentText ?? MAILING_CONSENT}
              </label>
              <p className="small muted" style={{ marginBottom: 0 }}>
                {mail.data?.pending
                  ? "Check your email and tap the confirm link before we send offers. Order and support emails always come through."
                  : "Signed-in users with a verified email are confirmed straight away. Website visitors always get a confirm email (double opt-in)."}
              </p>
              <Problem error={setMail.error} />
            </Card>

            <Card title="Quotes" right={<span className="small muted">Accept quotes in the app or from the Xero email.</span>}>
              <Table
                rows={quotes.data}
                empty="No quotes yet. Request one from the app shop."
                cols={[
                  { key: "no", label: "Request", render: (q) => <><b>{q.requestNo}</b>{q.xeroNumber && <div className="small muted">{q.xeroNumber}</div>}</> },
                  { key: "items", label: "Items", render: (q) => q.itemsLabel },
                  { key: "status", label: "Status", render: (q) => <Pill value={q.status} /> },
                  { key: "date", label: "Requested", render: (q) => date(q.createdAt) },
                  {
                    key: "total",
                    label: "Total inc GST",
                    num: true,
                    // API already nulls totals without price permission; UI still refuses to format when the member can't see money.
                    render: (q) => (!canSeeMoney || q.totalCents == null ? <span className="muted">—</span> : aud(q.totalCents)),
                  },
                ]}
              />
              <Problem error={quotes.error} />
            </Card>

            <Card title="Orders" right={<span className="small muted">Created when you accept a quote</span>}>
              <Table
                rows={orders.data}
                empty="No orders yet."
                cols={[
                  { key: "no", label: "Request", render: (o) => <b>{o.requestNo}</b> },
                  { key: "s", label: "Status", render: (o) => <Pill value={o.status} /> },
                  {
                    key: "tr",
                    label: "Tracking",
                    render: (o) =>
                      o.trackingNo ? (
                        o.trackingUrl ? (
                          <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer">
                            {o.carrier ? `${o.carrier} ` : ""}
                            {o.trackingNo}
                          </a>
                        ) : (
                          `${o.carrier ?? ""} ${o.trackingNo}`
                        )
                      ) : (
                        "—"
                      ),
                  },
                  { key: "d", label: "Created", render: (o) => date(o.createdAt) },
                  {
                    key: "t",
                    label: "Total",
                    num: true,
                    render: (o) => (!canSeeMoney || o.totalCents == null ? <span className="muted">—</span> : aud(o.totalCents)),
                  },
                ]}
              />
              <Problem error={orders.error} />
            </Card>

            <Card title="Trials and printer requests" right={<span className="small muted">21-day trial clock starts when we dispatch</span>}>
              <Table
                rows={trials.data}
                empty="No trials or printer requests yet. Start one from the app."
                cols={[
                  { key: "k", label: "Type", render: (r) => label(r.kind) },
                  { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
                  { key: "d", label: "Due", render: (r) => (r.dueOn ? date(r.dueOn) : "—") },
                  { key: "c", label: "Requested", render: (r) => date(r.createdAt) },
                ]}
              />
              <Problem error={trials.error} />
            </Card>

            <Card title="RFQs" right={<span className="small muted">Uploaded requests and POs</span>}>
              <Table
                rows={rfqs.data as { id: string; category: string; status: string; createdAt: string }[] | undefined}
                empty="No RFQs yet."
                cols={[
                  { key: "c", label: "Category", render: (r) => <b>{r.category}</b> },
                  { key: "s", label: "Status", render: (r) => <Pill value={r.status} /> },
                  { key: "d", label: "Submitted", render: (r) => date(r.createdAt) },
                ]}
              />
              <Problem error={rfqs.error} />
            </Card>

            <Card title="Registered printers" right={<span className="small muted">Warranty and serials from your account</span>}>
              <Table
                rows={printers.data}
                empty="No printers registered yet. Add them in the app with the serial label photo."
                cols={[
                  { key: "m", label: "Model", render: (p) => <><b>{p.model}</b><div className="small muted mono">{p.serial}</div></> },
                  { key: "site", label: "Site / line", render: (p) => [p.site, p.line].filter(Boolean).join(" / ") || "—" },
                  { key: "w", label: "Warranty ends", render: (p) => (p.warrantyEndsOn ? date(p.warrantyEndsOn) : "—") },
                  { key: "s", label: "Console", render: (p) => (p.consoleStatus ? <Pill value={p.consoleStatus} /> : <span className="muted">Not linked</span>) },
                ]}
              />
            </Card>

            <Card title="Printer Console" right={<span className="small muted">Checked by phone, tablet, PC or Site Gateway</span>}>
              <Table
                rows={consoleList.data?.printers}
                empty="No printers saved in Console yet. Add them in the app or the desktop app."
                cols={[
                  { key: "n", label: "Printer", render: (p) => <><b>{p.name}</b><div className="small muted mono">{p.mac}</div></> },
                  { key: "site", label: "Site / line", render: (p) => [p.siteName, p.line].filter(Boolean).join(" / ") || "—" },
                  { key: "s", label: "Status", render: (p) => <Pill value={p.status === "idle" ? "in_progress" : p.status}>{STATUS_LABEL[p.lastSnapshot ? deriveStatus(p.lastSnapshot) : p.status]}</Pill> },
                  { key: "a", label: "Alarm", render: (p) => p.alarmText ?? "—" },
                  { key: "t", label: "Last checked", render: (p) => <>{ago(p.lastCheckedAt)}{p.checkedBy && <div className="small muted">by {label(p.checkedBy)}</div>}</> },
                ]}
              />
              {(consoleList.data?.gateways.length ?? 0) > 0 && (
                <p className="small muted">
                  Site Gateways: {consoleList.data!.gateways.map((g) => `${g.name} (${g.online ? "online" : `offline, last seen ${ago(g.lastSeenAt)}`})`).join(" · ")}
                </p>
              )}
            </Card>

            <Card title="Share feedback">
              <p className="muted" style={{ marginTop: 0 }}>If the app helps your team, a Google review helps other Australian manufacturers find us. No rewards for reviews.</p>
              <a className="btn" href={CONTACT.googleReviewUrl} target="_blank" rel="noreferrer">Rate us on Google</a>
            </Card>

            <Card title="Rewards" right={<span className="small muted">Loyalty and vouchers — amounts only for your account</span>}>
              {rewards.isLoading && <p className="muted">Loading…</p>}
              {rewards.data && (
                <div style={{ display: "grid", gap: 12 }}>
                  <p style={{ margin: 0 }}>
                    <b>{rewards.data.loyalty.label}</b>
                    <span className="muted"> — {rewards.data.loyalty.into} of {rewards.data.loyalty.threshold} toward the next reward ({rewards.data.loyalty.remaining} to go).</span>
                  </p>
                  {canSeeMoney && rewards.data.creditCents > 0 && (
                    <p className="small" style={{ margin: 0 }}>Account credit: {aud(rewards.data.creditCents)}</p>
                  )}
                  {rewards.data.vouchers.length > 0 ? (
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {rewards.data.vouchers.map((v) => (
                        <li key={v.id}>{v.label}{v.expiresAt ? ` · expires ${date(v.expiresAt)}` : ""}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>No vouchers yet.</p>
                  )}
                  {rewards.data.referral?.url && (
                    <p className="small muted" style={{ margin: 0 }}>
                      Your referral link: <a href={rewards.data.referral.url}>{rewards.data.referral.code}</a>
                      {rewards.data.referral.signups > 0 ? ` · ${rewards.data.referral.signups} signup${rewards.data.referral.signups === 1 ? "" : "s"}` : ""}
                    </p>
                  )}
                </div>
              )}
              <Problem error={rewards.error} />
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
