import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Me } from "@ijp/shared";
import { BRAND, CONTACT } from "@ijp/shared";
import { api, API_URL, APP_VERSION, WEB_URL } from "../lib/api";
import { Card, Header } from "../components/ui";

export function SettingsPage({ me, onSignOut }: { me: Me | null; onSignOut: () => void }) {
  const qc = useQueryClient();
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get() });
  const setMail = useMutation({ mutationFn: (v: boolean) => api.mailingList.set(v, "desktop"), onSuccess: () => void qc.invalidateQueries({ queryKey: ["mailing-list"] }) });
  return (
    <>
      <Header title="Account" sub="Most account settings live in the phone app and on the website.">
        <button className="btn" onClick={onSignOut}>Sign out</button>
      </Header>
      <div className="grid2">
        <Card title="You">
          <table className="list">
            <tbody>
              <tr><td className="muted">Name</td><td>{me?.user.name}</td></tr>
              <tr><td className="muted">Email</td><td>{me?.user.email}</td></tr>
              <tr><td className="muted">Role</td><td>{me?.member?.role ?? "—"}</td></tr>
              <tr><td className="muted">Business</td><td>{me?.business?.name ?? "—"}</td></tr>
            </tbody>
          </table>
          <p className="small"><a href={`${WEB_URL}/account`} target="_blank" rel="noreferrer">Manage team, sites and billing on the website</a></p>
        </Card>
        <Card title="Offers and updates">
          <label className="check">
            <input type="checkbox" checked={mail.data?.subscribed ?? false} disabled={setMail.isPending} onChange={(e) => setMail.mutate(e.target.checked)} />
            Email me INKJETPRINT news and special offers
          </label>
          <p className="small muted">{mail.data?.pending ? "Check your email and tap the confirm link before we send offers." : "Unsubscribe any time. Order and support emails always come through."}</p>
          <p className="small muted">This app shows Windows / Mac notifications for order updates, printer alarms from your Site Gateway, and offers you've said yes to.</p>
          <p className="small"><a href={CONTACT.googleReviewUrl}>Rate us on Google</a></p>
        </Card>
        <Card title="About">
          <table className="list">
            <tbody>
              <tr><td className="muted">App</td><td>{BRAND.name} desktop {APP_VERSION}</td></tr>
              <tr><td className="muted">Server</td><td className="mono">{API_URL}</td></tr>
              <tr><td className="muted">Help</td><td>{CONTACT.supportPhone} · {CONTACT.salesEmail}</td></tr>
            </tbody>
          </table>
          <p className="small muted">{BRAND.legalName} · ABN {BRAND.abn}</p>
        </Card>
      </div>
    </>
  );
}
