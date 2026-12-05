/**
 * Site Gateway (v3 09.6). Turns an always-on site PC into the business's eyes on its printers.
 * The token is created once by the API, shown to this app only, and kept in the OS keychain.
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { disable as autostartOff, enable as autostartOn, isEnabled as autostartIsOn } from "@tauri-apps/plugin-autostart";
import { api, APP_VERSION } from "../lib/api";
import { forgetGateway, gatewayIdOnThisPc, runOnce, saveGatewayToken, startGateway, stopGateway, subscribe, type GatewayState } from "../lib/gateway";
import { getSysInfo, startWithOsLabel } from "../lib/platform";
import { clampGatewayInterval } from "../lib/shift";
import { native } from "../lib/tauri";
import { ago, Card, EmptyState, Field, Header, Problem } from "../components/ui";

export function GatewayPage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["console"], queryFn: () => api.console.list() });
  const [gw, setGw] = useState<GatewayState | null>(null);
  const [localId, setLocalId] = useState<string | null | undefined>(undefined);
  useEffect(() => subscribe(setGw), []);
  useEffect(() => void gatewayIdOnThisPc().then(setLocalId), [gw?.gatewayId]);

  const thisOne = list.data?.gateways.find((g) => g.id === localId) ?? null;
  const others = (list.data?.gateways ?? []).filter((g) => g.id !== localId);

  return (
    <>
      <Header title="Site Gateway" sub="Leave this PC on at the site and it checks your printers on a timer, so you can see them from anywhere in the app. Status only — it never starts or stops a printer." />
      {localId === undefined ? null : localId ? (
        <ThisGateway id={localId} summary={thisOne} state={gw} printers={list.data?.printers ?? []} onRemoved={() => (setLocalId(null), void qc.invalidateQueries({ queryKey: ["console"] }))} />
      ) : list.data?.canManage ? (
        <SetUp onDone={(id) => (setLocalId(id), void qc.invalidateQueries({ queryKey: ["console"] }))} />
      ) : (
        <Card>
          <EmptyState title="Owner or manager required">Only the owner or a manager can set up a Site Gateway. Ask them to sign in on this PC to set it up.</EmptyState>
        </Card>
      )}
      {others.length > 0 && (
        <Card title="Other gateways in your business">
          <table className="list">
            <thead><tr><th>Name</th><th>Site</th><th>PC</th><th>Printers</th><th>Last seen</th></tr></thead>
            <tbody>
              {others.map((g) => (
                <tr key={g.id}>
                  <td><b>{g.name}</b></td>
                  <td>{g.siteName ?? "—"}</td>
                  <td className="small">{g.pcName ?? "—"} {g.appVersion && <span className="muted">v{g.appVersion}</span>}</td>
                  <td>{g.printersWatched}</td>
                  <td>{g.online ? <span className="pill printing">Online</span> : <span className="pill not_reachable">Offline · {ago(g.lastSeenAt)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}

function SetUp({ onDone }: { onDone: (id: string) => void }) {
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites() });
  const [name, setName] = useState("");
  const [siteId, setSiteId] = useState("");
  const [interval, setIntervalS] = useState(60);
  const [cycle, setCycle] = useState(false);
  const [shift, setShift] = useState(false);
  const [start, setStart] = useState("06:00");
  const [end, setEnd] = useState("18:00");
  const [boot, setBoot] = useState(true);
  const [osLabel, setOsLabel] = useState("Start with this computer");
  useEffect(() => {
    void getSysInfo().then((s) => setOsLabel(startWithOsLabel(s?.os)));
  }, []);

  const create = useMutation({
    mutationFn: async () => {
      const sys = await native.systemInfo();
      const intervalSeconds = clampGatewayInterval(interval);
      const r = await api.gateways.create({
        name: name.trim(),
        siteId: siteId || undefined,
        pcName: sys.hostName,
        os: sys.longOsVersion,
        appVersion: APP_VERSION,
        settings: { intervalSeconds, cycleSoftAp: cycle, shiftHoursOnly: shift, shiftStart: shift ? start : undefined, shiftEnd: shift ? end : undefined },
      });
      await saveGatewayToken(r.id, r.token);
      if (boot) await autostartOn().catch(() => undefined);
      await startGateway(intervalSeconds);
      void runOnce();
      return r.id;
    },
    onSuccess: onDone,
  });

  return (
    <Card title="Set up this PC as a Site Gateway">
      <div className="note" style={{ marginBottom: 14 }}>
        Best set-up: this PC is plugged into the site network by cable, stays on, and sits within Wi-Fi range of the printers. Printers on site Wi-Fi or Ethernet are checked directly. Printers on their own Wi-Fi (NEX-…) are only checked if you turn on <b>Visit printer Wi-Fi</b> — the PC's Wi-Fi then hops to each printer and back. Status only — nothing in the cloud can control a printer.
      </div>
      <div className="grid3">
        <Field label="Gateway name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Factory office PC" />
        </Field>
        <Field label="Site">
          <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">—</option>
            {sites.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Check every">
          <select value={interval} onChange={(e) => setIntervalS(Number(e.target.value))}>
            {[30, 60, 120, 300, 600, 900].map((s) => <option key={s} value={s}>{s < 60 ? `${s} seconds` : `${s / 60} minute${s === 60 ? "" : "s"}`}</option>)}
          </select>
        </Field>
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
        <label className="check"><input type="checkbox" checked={cycle} onChange={(e) => setCycle(e.target.checked)} /> Visit printer Wi-Fi (NEX-…) printers — only if this PC is on the site network by cable</label>
        <label className="check"><input type="checkbox" checked={shift} onChange={(e) => setShift(e.target.checked)} /> Only during shift hours</label>
        {shift && (
          <div className="row">
            <Field label="From"><input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label="To"><input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
          </div>
        )}
        <label className="check"><input type="checkbox" checked={boot} onChange={(e) => setBoot(e.target.checked)} /> {osLabel} and run in the background</label>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn primary" disabled={name.trim().length < 2 || create.isPending} onClick={() => create.mutate()}>
          {create.isPending ? "Setting up…" : "Turn on Site Gateway"}
        </button>
        <Problem error={create.error} />
      </div>
    </Card>
  );
}

function ThisGateway(props: {
  id: string;
  summary: { name: string; online: boolean; lastSeenAt: string | null; printersWatched: number } | null;
  state: GatewayState | null;
  printers: { id: string; name: string; connectionType: string; mac: string }[];
  onRemoved: () => void;
}) {
  const { id, summary, state, printers } = props;
  const [boot, setBoot] = useState<boolean | null>(null);
  const [watch, setWatch] = useState<string[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [osLabel, setOsLabel] = useState("Start with this computer");
  useEffect(() => void autostartIsOn().then(setBoot).catch(() => setBoot(null)), []);
  useEffect(() => {
    void getSysInfo().then((s) => setOsLabel(startWithOsLabel(s?.os)));
  }, []);

  const saveWatch = useMutation({ mutationFn: (ids: string[]) => api.gateways.update(id, { watchPrinterIds: ids }) });

  return (
    <>
      <div className="grid3">
        <Card title="This PC">
          <p style={{ margin: 0 }}>
            <b>{summary?.name ?? state?.name ?? "Site Gateway"}</b>
          </p>
          <p className="small muted">{state?.enabled ? "Checking printers" : "Paused"} · last run {ago(state?.lastRunAt)}</p>
          <div className="row">
            {state?.enabled ? (
              <button type="button" className="btn" onClick={() => void stopGateway()}>Pause</button>
            ) : (
              <button type="button" className="btn primary" onClick={() => void startGateway(60)}>Resume</button>
            )}
            <button type="button" className="btn" disabled={state?.running} onClick={() => void runOnce()}>{state?.running ? "Checking…" : "Check now"}</button>
          </div>
        </Card>
        <Card title="Seen by the app">
          {summary?.online ? <span className="pill printing">Online</span> : <span className="pill not_reachable">Offline</span>}
          <p className="small muted">Last report {ago(summary?.lastSeenAt)}. If this PC stops reporting for about 5 minutes, the owner gets an offline notification (and again when it returns).</p>
        </Card>
        <Card title={osLabel}>
          <label className="check">
            <input
              type="checkbox"
              checked={!!boot}
              disabled={boot === null}
              onChange={async (e) => {
                try {
                  if (e.target.checked) await autostartOn();
                  else await autostartOff();
                  setBoot(e.target.checked);
                } catch (err) {
                  setError(err);
                }
              }}
            />
            Run in the background when this computer starts
          </label>
          <p className="small muted">Disable sleep/hibernate on the gateway PC, or checks stop overnight. Prefer Ethernet for the site network.</p>
        </Card>
      </div>

      <Problem error={error} />

      <div className="grid2" style={{ marginTop: 16 }}>
        <Card
          title="Printers this PC watches"
          right={
            watch && (
              <button className="btn primary" disabled={saveWatch.isPending} onClick={() => saveWatch.mutate(watch, { onSuccess: () => setWatch(null) })}>
                Save
              </button>
            )
          }
        >
          {printers.length === 0 ? (
            <p className="muted">No printers saved yet — add them on the Printers page.</p>
          ) : (
            <div style={{ display: "grid", gap: 6 }}>
              {printers.map((p) => {
                const on = watch ? watch.includes(p.id) : true;
                const row = state?.printers.find((x) => x.id === p.id);
                return (
                  <label key={p.id} className="check" style={{ justifyContent: "space-between" }}>
                    <span className="check">
                      <input type="checkbox" checked={on} onChange={(e) => setWatch((w) => { const cur = w ?? printers.map((x) => x.id); return e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id); })} />
                      {p.name} <span className="mono muted">{p.mac}</span>
                    </span>
                    <span className="small muted">{row ? `${row.status} · ${ago(row.at)}` : p.connectionType === "printer_wifi" ? "Needs Visit printer Wi-Fi" : ""}</span>
                  </label>
                );
              })}
            </div>
          )}
          <Problem error={saveWatch.error} />
        </Card>
        <Card title="Activity">
          <div className="log">
            {(state?.log ?? []).length === 0 && <p className="muted">Nothing yet.</p>}
            {state?.log.map((l, i) => (
              <div key={i} className={l.level}>
                <span className="muted">{new Date(l.at).toLocaleTimeString("en-AU")}</span> {l.text}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="muted small">Removing the gateway deletes its token from this PC and from your business.</span>
          <button
            className="btn danger"
            onClick={async () => {
              if (!confirm("Remove the Site Gateway from this PC?")) return;
              try {
                await api.gateways.remove(id);
              } catch {
                /* already gone on the server */
              }
              await forgetGateway();
              await autostartOff().catch(() => undefined);
              props.onRemoved();
            }}
          >
            Remove gateway
          </button>
        </div>
      </Card>
    </>
  );
}
