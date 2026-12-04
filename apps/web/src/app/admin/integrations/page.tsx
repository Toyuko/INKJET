"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { Card, Head, Problem } from "@/components/ui";

type Ints = { xero: { connected: boolean; connectUrl: string }; stripe: { configured: boolean }; abn: { configured: boolean }; youtube: { configured: boolean }; push: { configured: boolean } };

function Body() {
  const q = useAdmin<Ints>("/integrations");
  const justConnected = useSearchParams().get("xero") === "connected";
  const sync = useAdminAction(() => admin.post("/integrations/xero/sync-items"));
  const ok = (b: boolean | undefined) => (b ? <span className="pill green">Connected</span> : <span className="pill amber">Not set up</span>);
  return (
    <>
      <Head title="Integrations" sub="Keys live in the server's environment, never in the apps." />
      <Problem error={q.error ?? sync.error} />
      {justConnected && <div className="note" style={{ marginBottom: 12 }}>Xero connected.</div>}
      <div className="grid2">
        <Card title="Xero" right={ok(q.data?.xero.connected)}>
          <p className="small">Contacts, quotes (sent as SENT with PDF), invoices, payments and item codes.</p>
          <div className="row">
            {q.data && <a className="btn primary sm" href={q.data.xero.connectUrl}>{q.data.xero.connected ? "Reconnect" : "Connect Xero"}</a>}
            <button className="btn sm" disabled={!q.data?.xero.connected || sync.isPending} onClick={() => sync.mutate(undefined)}>Sync item codes</button>
          </div>
        </Card>
        <Card title="Stripe" right={ok(q.data?.stripe.configured)}><p className="small">Saved cards and BECS direct debit. Card numbers stay with Stripe — never in our database.</p></Card>
        <Card title="ABN Lookup" right={ok(q.data?.abn.configured)}><p className="small">Checks the ABN and business name when a business signs up.</p></Card>
        <Card title="YouTube" right={ok(q.data?.youtube.configured)}><p className="small">Pulls the INKJETPRINT channel's videos into the app every night. Unbranded agent videos never go on YouTube.</p></Card>
        <Card title="Push notifications" right={ok(q.data?.push.configured)}><p className="small">Expo push service for iPhone and Android.</p></Card>
      </div>
    </>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
