"use client";
import { useAdmin } from "@/lib/admin";
import { dateTime, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

type ML = { total: number; subscribed: number; pending: number; unsubscribed: number; latest: { email: string; name: string | null; businessName: string | null; source: string; status: string; consentAt: string }[] };

export default function MailingListPage() {
  const q = useAdmin<ML>("/mailing-list");
  return (
    <>
      <Head title="Mailing list" sub="Sign-ups from the app, desktop app, website and agents' websites. Consent wording and time are stored with each one.">
        <a className="btn primary" href="/v1/admin/mailing-list?format=csv">Export subscribed (CSV)</a>
      </Head>
      <Problem error={q.error} />
      <div className="grid4" style={{ marginBottom: 16 }}>
        <div className="stat"><b>{q.data?.subscribed ?? "…"}</b><span>Subscribed</span></div>
        <div className="stat"><b>{q.data?.pending ?? "…"}</b><span>Waiting to confirm</span></div>
        <div className="stat"><b>{q.data?.unsubscribed ?? "…"}</b><span>Unsubscribed</span></div>
        <div className="stat"><b>{q.data?.total ?? "…"}</b><span>All time</span></div>
      </div>
      <div className="warn small" style={{ marginBottom: 12 }}>Every marketing email must name INKJETPRINT and carry the unsubscribe link (the campaign sender adds it). Never email anyone who is pending or unsubscribed.</div>
      <Card title="Latest">
        <Table rows={q.data?.latest} cols={[
          { key: "e", label: "Email", render: (r) => <><b>{r.email}</b><div className="small muted">{[r.name, r.businessName].filter(Boolean).join(" · ")}</div></> },
          { key: "s", label: "From", render: (r) => label(r.source) },
          { key: "st", label: "Status", render: (r) => <Pill value={r.status === "subscribed" ? "active" : r.status === "pending" ? "pending" : "declined"}>{r.status}</Pill> },
          { key: "t", label: "Consent", render: (r) => dateTime(r.consentAt) },
        ]} />
      </Card>
    </>
  );
}
