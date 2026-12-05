import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Me } from "@ijp/shared";
import { BRAND, CONTACT } from "@ijp/shared";
import { api, API_URL, APP_VERSION, WEB_URL } from "../lib/api";
import { loadPrefs, savePrefs, type DesktopPrefs } from "../lib/prefs";
import { Card, Header } from "../components/ui";

export function SettingsPage({ me, onSignOut }: { me: Me | null; onSignOut: () => void }) {
  const qc = useQueryClient();
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get() });
  const setMail = useMutation({ mutationFn: (v: boolean) => api.mailingList.set(v, "desktop"), onSuccess: () => void qc.invalidateQueries({ queryKey: ["mailing-list"] }) });
  const [prefs, setPrefs] = useState<DesktopPrefs>(() => loadPrefs());

  function updatePref<K extends keyof DesktopPrefs>(key: K, value: DesktopPrefs[K]) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    savePrefs(next);
  }

  return (
    <>
      <Header title="Account" sub="Same business account as the phone and tablet apps. Service messages stay on.">
        <button type="button" className="btn" onClick={onSignOut}>
          Sign out
        </button>
      </Header>
      <div className="grid2">
        <Card title="You">
          <table className="list">
            <tbody>
              <tr>
                <td className="muted">Name</td>
                <td>{me?.user.name}</td>
              </tr>
              <tr>
                <td className="muted">Email</td>
                <td>
                  {me?.user.email}{" "}
                  {me?.user.emailVerified ? <span className="badge ok">Verified</span> : <span className="badge warn">Not verified</span>}
                </td>
              </tr>
              <tr>
                <td className="muted">Role</td>
                <td>{me?.member?.role ?? "—"}</td>
              </tr>
              <tr>
                <td className="muted">Business</td>
                <td>{me?.business?.name ?? "—"}</td>
              </tr>
              <tr>
                <td className="muted">Account</td>
                <td>{me?.business?.approved ? "Approved" : me?.business ? "Pending approval" : "—"}</td>
              </tr>
            </tbody>
          </table>
          <p className="small">
            <a href={`${WEB_URL}/account`} target="_blank" rel="noreferrer">
              Manage team, sites and billing on the website
            </a>
          </p>
        </Card>
        <Card title="Notifications on this PC">
          <div style={{ display: "grid", gap: 8 }}>
            <label className="check">
              <input type="checkbox" checked={prefs.notifyOrders} onChange={(e) => updatePref("notifyOrders", e.target.checked)} />
              Order and quote updates
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.notifyGateway} onChange={(e) => updatePref("notifyGateway", e.target.checked)} />
              Site Gateway offline / restored
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.notifyAlarms} onChange={(e) => updatePref("notifyAlarms", e.target.checked)} />
              Printer alarms from Site Gateway
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.notifyMarketing} onChange={(e) => updatePref("notifyMarketing", e.target.checked)} />
              Special offers (only if you opted in)
            </label>
          </div>
          <p className="small muted">Service and order messages are required. Marketing is capped at two pushes per week by the server.</p>
        </Card>
        <Card title="Offers and updates">
          <label className="check">
            <input type="checkbox" checked={mail.data?.subscribed ?? false} disabled={setMail.isPending} onChange={(e) => setMail.mutate(e.target.checked)} />
            Email me INKJETPRINT news and special offers
          </label>
          <p className="small muted">
            {mail.data?.pending
              ? "Check your email and tap the confirm link before we send offers (double opt-in)."
              : "Unsubscribe any time. Order and support emails always come through."}
          </p>
          <p className="small">
            <a href={CONTACT.googleReviewUrl}>Rate us on Google</a>
          </p>
        </Card>
        <Card title="About">
          <table className="list">
            <tbody>
              <tr>
                <td className="muted">App</td>
                <td>
                  {BRAND.name} desktop {APP_VERSION}
                </td>
              </tr>
              <tr>
                <td className="muted">Updates</td>
                <td className="small muted">Signed auto-update not configured yet (owner decision 48).</td>
              </tr>
              <tr>
                <td className="muted">Server</td>
                <td className="mono">{API_URL}</td>
              </tr>
              <tr>
                <td className="muted">Help</td>
                <td>
                  {CONTACT.supportPhone} · {CONTACT.salesEmail}
                </td>
              </tr>
              <tr>
                <td className="muted">Privacy</td>
                <td>
                  <a href={`${WEB_URL}/privacy`} target="_blank" rel="noreferrer">
                    Privacy information
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="small muted">
            {BRAND.legalName} · ABN {BRAND.abn}
          </p>
        </Card>
      </div>
    </>
  );
}
