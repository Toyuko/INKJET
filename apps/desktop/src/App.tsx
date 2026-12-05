import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONTACT, deriveStatus } from "@ijp/shared";
import { api, loadSession, setBusinessId, signOut } from "./lib/api";
import { gatewayIdOnThisPc, startGateway } from "./lib/gateway";
import { startInboxNotifications, stopInboxNotifications } from "./lib/notifications";
import { inTauri } from "./lib/tauri";
import { ConnectionDot, StatusPill } from "./components/ui";
import { SignIn } from "./pages/SignIn";
import { ConsolePage } from "./pages/Console";
import { GatewayPage } from "./pages/Gateway";
import { SoftwarePage } from "./pages/Software";
import { DownloadsPage } from "./pages/Downloads";
import { SettingsPage } from "./pages/Settings";

type Tab = "console" | "gateway" | "software" | "downloads" | "settings";
const TABS: { id: Tab; label: string; shortcut: string }[] = [
  { id: "console", label: "Printers", shortcut: "1" },
  { id: "gateway", label: "Site Gateway", shortcut: "2" },
  { id: "software", label: "Xonnect & software", shortcut: "3" },
  { id: "downloads", label: "Downloads", shortcut: "4" },
  { id: "settings", label: "Account", shortcut: "5" },
];

export function App() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [tab, setTab] = useState<Tab>("console");
  const [online, setOnline] = useState<boolean | null>(typeof navigator !== "undefined" ? navigator.onLine : null);

  useEffect(() => {
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      if (!cancelled) setReady(true);
    }, 2500);
    void loadSession()
      .then((ok) => {
        if (!cancelled) {
          setSignedIn(ok);
          setReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.altKey || e.metaKey) || e.ctrlKey) return;
      const hit = TABS.find((t) => t.shortcut === e.key);
      if (hit) {
        e.preventDefault();
        setTab(hit.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get(), enabled: signedIn });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
    if (me.error && (me.error as { status?: number }).status === 401) setSignedIn(false);
  }, [me.data, me.error]);

  const consoleList = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), enabled: signedIn, refetchInterval: 60_000 });

  const statusSummary = useMemo(() => {
    const printers = consoleList.data?.printers ?? [];
    const counts: Record<string, number> = { printing: 0, idle: 0, alarm: 0, not_reachable: 0, not_checked: 0 };
    for (const p of printers) {
      const s = deriveStatus(p.lastSnapshot) === "not_checked" ? p.status : deriveStatus(p.lastSnapshot);
      counts[s] = (counts[s] ?? 0) + 1;
    }
    return { total: printers.length, counts };
  }, [consoleList.data]);

  useEffect(() => {
    if (!signedIn) return;
    void startInboxNotifications();
    return () => stopInboxNotifications();
  }, [signedIn]);

  // Started with OS (--gateway) or a gateway already set up on this PC: keep checking in the background.
  useEffect(() => {
    if (!inTauri) return;
    void gatewayIdOnThisPc().then((id) => {
      if (id) void startGateway(60).catch(() => undefined);
    });
  }, []);

  if (!ready) {
    return (
      <div className="center" role="status" aria-live="polite">
        <div className="card signin">
          <div className="logo">
            INKJET<span>PRINT</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Starting…
          </p>
        </div>
      </div>
    );
  }
  if (!signedIn) return <SignIn onDone={() => setSignedIn(true)} />;

  return (
    <div className="shell">
      <nav className="side" aria-label="Main">
        <div className="logo">
          INKJET<span>PRINT</span>
        </div>
        <div className="tag">More Than Ink.</div>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? "on" : ""}
            aria-current={tab === t.id ? "page" : undefined}
            title={`${t.label} (Alt+${t.shortcut})`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
        <div className="grow" />
        <div className="status-strip">
          <ConnectionDot online={online} />
          {statusSummary.total > 0 && (
            <div className="summary" aria-label="Printer status summary">
              {(statusSummary.counts.alarm ?? 0) > 0 && <StatusPill status="alarm" />}
              {(statusSummary.counts.printing ?? 0) > 0 && <StatusPill status="printing" />}
              {(statusSummary.counts.not_reachable ?? 0) > 0 && <StatusPill status="not_reachable" />}
              <span className="small muted">{statusSummary.total} printer{statusSummary.total === 1 ? "" : "s"}</span>
            </div>
          )}
        </div>
        <div className="who">
          <b>{me.data?.business?.name ?? "…"}</b>
          {me.data?.user.name}
          {!me.data?.user.emailVerified && <div className="badge warn" style={{ marginTop: 6 }}>Email not verified</div>}
          <div style={{ marginTop: 8 }}>
            Help: <a href={`tel:${CONTACT.supportPhoneIntl}`}>{CONTACT.supportPhone}</a>
          </div>
        </div>
      </nav>
      <main className="main" id="main">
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
