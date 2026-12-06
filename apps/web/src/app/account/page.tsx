"use client";
/** Signed-in customer dashboard on the web. Detail lives in the /account/* sections; ordering and team chat live in the app. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CONTACT, deriveStatus, STATUS_LABEL } from "@ijp/shared";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { ago, aud, date, label } from "@/lib/format";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function Account() {
  const router = useRouter();
  const { me, data, ready, canSeeMoney } = useMe("/account");
  const careDue = Boolean(data?.member && !data.member.careGuideAckAt);

  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: ready });
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => api.orders.list(), enabled: ready });
  const trials = useQuery({ queryKey: ["trials"], queryFn: () => api.trials.list(), enabled: ready });
  const rfqs = useQuery({ queryKey: ["rfqs"], queryFn: () => api.rfqs.list(), enabled: ready });
  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: ready });
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: ready });
  const tickets = useQuery({ queryKey: ["support-tickets"], queryFn: () => api.support.list() as Promise<{ status: string }[]>, enabled: ready });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: ready });

  const awaiting = (quotes.data ?? []).filter((q) => q.status === "sent" || q.status === "viewed");
  const openTickets = (tickets.data ?? []).filter((t) => !["resolved", "closed"].includes(t.status));
  const activeOrders = (orders.data ?? []).filter((o) => !["delivered", "cancelled"].includes(o.status));

  return (
    <>
      <div className="row between" style={{ alignItems: "flex-start", marginBottom: 8 }}>
        <div>
          <h1 style={{ marginTop: 0, marginBottom: 6 }}>{data?.business?.name ?? "Your account"}</h1>
          {data?.user && (
            <p className="small muted" style={{ margin: 0 }}>
              {data.user.name} · {data.user.email}
              {data.member && <> · <Pill value={data.member.role}>{label(data.member.role)}</Pill></>}
              {data.business?.abn && <> · ABN {data.business.abn}</>}
            </p>
          )}
        </div>
        <div className="row">
          <a className="btn sm" href="inkjetprint://home">Open the app</a>
        </div>
      </div>

      {data && !data.business && (
        <Card title="Add your business">
          <p>Add your business with its ABN here on the web, or in the INKJETPRINT app. We approve new businesses within one business day.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <Link className="btn primary" href="/account/onboarding">Add your business</Link>
            <a className="btn" href="inkjetprint://onboarding">Continue in the app</a>
          </div>
        </Card>
      )}
      {data?.user && !data.user.emailVerified && (
        <div className="warn" style={{ marginBottom: 16 }}>
          <b>Verify your email</b>
          <p style={{ margin: "6px 0 10px" }}>Check your inbox for the INKJETPRINT link. Business registration and quotes stay locked until your email is verified.</p>
          <Link className="btn primary" href="/verify-email">Email verification help</Link>
        </div>
      )}

      {data?.business && !data.business.approved && (
        <div className="note">Thanks — we&apos;re checking your account. You&apos;ll get a notification when it&apos;s approved. Questions? {CONTACT.supportPhone}</div>
      )}

      {careDue ? (
        <div className="warn" style={{ marginBottom: 16 }}>
          <b>Read the Cartridge Care Guide</b>
          <p style={{ margin: "6px 0 10px" }}>Operators on the line need this before the first cartridge claim. No alcohol on the printhead — ANSER wiper cloths only.</p>
          <Link className="btn primary" href="/account/care-guide">Open care guide</Link>
        </div>
      ) : null}

      <Problem error={me.error} />

      {ready && (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="portal-stats">
            <Link className={`stat${awaiting.length ? " hot" : ""}`} href="/account/quotes">
              <b>{quotes.data ? awaiting.length : "—"}</b>
              <span>Quotes awaiting your decision</span>
            </Link>
            <Link className="stat" href="/account/orders">
              <b>{orders.data ? activeOrders.length : "—"}</b>
              <span>Active orders</span>
            </Link>
            <Link className="stat" href="/account/printers">
              <b>{printers.data ? printers.data.length : "—"}</b>
              <span>Registered printers</span>
            </Link>
            <Link className="stat" href="/account/support">
              <b>{tickets.data ? openTickets.length : "—"}</b>
              <span>Open support tickets</span>
            </Link>
          </div>

          <Card title="Quotes" right={<Link className="btn sm" href="/account/quotes">All quotes</Link>}>
            <Table
              rows={(awaiting.length ? awaiting : quotes.data)?.slice(0, 5)}
              empty="No quotes yet. Request one from a product page or the app shop."
              onRow={(q) => {
                router.push(`/account/quotes/${q.id}`);
              }}
              cols={[
                { key: "no", label: "Request", render: (q) => <><b>{q.requestNo}</b>{q.xeroNumber && <div className="small muted">{q.xeroNumber}</div>}</> },
                { key: "items", label: "Items", render: (q) => q.itemsLabel },
                { key: "status", label: "Status", render: (q) => <Pill value={q.status} /> },
                {
                  key: "total",
                  label: "Total inc GST",
                  num: true,
                  render: (q) => (!canSeeMoney || q.totalCents == null ? <span className="muted">—</span> : aud(q.totalCents)),
                },
              ]}
            />
            <Problem error={quotes.error} />
          </Card>

          <Card title="Recent orders" right={<Link className="btn sm" href="/account/orders">All orders</Link>}>
            <Table
              rows={orders.data?.slice(0, 5)}
              empty="No orders yet. Orders are created when you accept a quote."
              onRow={(o) => {
                router.push(`/account/orders/${o.id}`);
              }}
              cols={[
                { key: "no", label: "Request", render: (o) => <b>{o.requestNo}</b> },
                { key: "s", label: "Status", render: (o) => <Pill value={o.status} /> },
                { key: "d", label: "Created", render: (o) => date(o.createdAt) },
                { key: "t", label: "Total", num: true, render: (o) => (!canSeeMoney || o.totalCents == null ? <span className="muted">—</span> : aud(o.totalCents)) },
              ]}
            />
            <Problem error={orders.error} />
          </Card>

          <div className="grid2">
            <Card title="Support" right={<Link className="btn sm primary" href="/account/support/new">New request</Link>}>
              <p className="muted" style={{ marginTop: 0 }}>
                Report a cartridge or printer problem, or open your tickets. Line stopped? Call {CONTACT.supportPhone}.
              </p>
              <div className="row" style={{ gap: 8 }}>
                <Link className="btn" href="/account/support">My tickets</Link>
                <Link className="btn" href="/account/care-guide">Care guide</Link>
              </div>
            </Card>
            <Card title="Manage your account">
              <div className="row" style={{ gap: 8 }}>
                <Link className="btn" href="/account/team">Team</Link>
                <Link className="btn" href="/account/sites">Sites and lines</Link>
                <Link className="btn" href="/account/downloads">Downloads</Link>
                <Link className="btn" href="/account/settings">Settings</Link>
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>Ordering, printer registration photos and team chat are also in the INKJETPRINT app.</p>
            </Card>
          </div>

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
    </>
  );
}
