import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, loadSession, setBusinessId, signOut } from "./lib/api";
import { gatewayIdOnThisPc, startGateway } from "./lib/gateway";
import { startInboxNotifications, stopInboxNotifications } from "./lib/notifications";
import { inTauri } from "./lib/tauri";
import { SignIn } from "./pages/SignIn";
import { ConsolePage } from "./pages/Console";
import { GatewayPage } from "./pages/Gateway";
import { SoftwarePage } from "./pages/Software";
import { DownloadsPage } from "./pages/Downloads";
import { SettingsPage } from "./pages/Settings";

type Tab = "console" | "gateway" | "software" | "downloads" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "console", label: "Printers" },
  { id: "gateway", label: "Site Gateway" },
  { id: "software", label: "Xonnect & software" },
  { id: "downloads", label: "Downloads" },
  { id: "settings", label: "Account" },
];

export function App() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [tab, setTab] = useState<Tab>("console");

  useEffect(() => {
    void loadSession().then((ok) => {
      setSignedIn(ok);
      setReady(true);
    });
  }, []);

  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get(), enabled: signedIn });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
    if (me.error && (me.error as { status?: number }).status === 401) setSignedIn(false);
  }, [me.data, me.error]);

  useEffect(() => {
    if (!signedIn) return;
    void startInboxNotifications();
    return () => stopInboxNotifications();
  }, [signedIn]);

  // Started with Windows (--gateway) or a gateway already set up on this PC: keep checking in the background.
  useEffect(() => {
    if (!inTauri) return;
    void gatewayIdOnThisPc().then((id) => {
      if (id) void startGateway(60).catch(() => undefined);
    });
  }, []);

  if (!ready) return null;
  if (!signedIn) return <SignIn onDone={() => setSignedIn(true)} />;

  return (
    <div className="shell">
      <nav className="side">
        <div className="logo">
          INKJET<span>PRINT</span>
        </div>
        <div className="tag">More Than Ink.</div>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <div className="grow" />
        <div className="who">
          <b>{me.data?.business?.name ?? "…"}</b>
          {me.data?.user.name}
          <div style={{ marginTop: 8 }}>
            Help: <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
          </div>
        </div>
      </nav>
      <main className="main">
        {tab === "console" && <ConsolePage />}
        {tab === "gateway" && <GatewayPage />}
        {tab === "software" && <SoftwarePage />}
        {tab === "downloads" && <DownloadsPage />}
        {tab === "settings" && (
          <SettingsPage
            me={me.data ?? null}
            onSignOut={async () => {
              await signOut();
              setSignedIn(false);
            }}
          />
        )}
      </main>
    </div>
  );
}
