/**
 * Printer Console on the PC (v3 09.5). The saved printer list is the same one the phone and tablet see.
 *  - Check: reads status over TCP 25001 on the local network (never through the cloud).
 *  - Site Wi-Fi / Ethernet checks need no Soft AP password — preferred read-only path.
 *  - Printer Wi-Fi (NEX-…): joins open Soft AP by default; stored password only if the owner set one (decision 47).
 *  - Web Console: opens http://<printer IP>/ — for printer Wi-Fi set-ups the PC joins NEX-<MAC> first.
 *  - Scan: finds ANSER printers on this network (UDP 25002) so they can be saved by MAC.
 *  - This app never sends start/stop (46h). Status only.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { alarmText, deriveStatus, extractMacFromText, normaliseMac, SOFT_AP_IP, ssidForMac, type ConnectionType, type ConsolePrinter, type PrinterSnapshot } from "@ijp/shared";
import type { ScanResult } from "@ijp/protocol";
import { api, WEB_URL } from "../lib/api";
import { native } from "../lib/tauri";
import { anser, findIpForMac, scanNetwork } from "../lib/transport";
import { ago, Card, ConfirmDialog, EmptyState, Field, Header, InkBars, Problem, StatusPill } from "../components/ui";

const CONN_LABEL: Record<ConnectionType, string> = { printer_wifi: "Printer Wi-Fi (NEX-…)", site_wifi: "Site Wi-Fi", ethernet: "Ethernet" };

function isSiteNetwork(p: ConsolePrinter) {
  return p.connectionType === "site_wifi" || p.connectionType === "ethernet";
}

async function reach(p: ConsolePrinter): Promise<{ host: string; joined: string | null; home: string | null }> {
  if (p.connectionType === "printer_wifi") {
    const info = await api.console.connectInfo(p.id);
    const home = await native.wifiCurrent();
    const ssid = info.ssid ?? ssidForMac(p.mac);
    // Open Soft AP (null/empty password) is the common case — no Soft AP password required.
    if (home !== ssid) {
      try {
        await native.wifiJoin(ssid, info.wifiPassword);
      } catch (e) {
        const hint = info.wifiPassword
          ? "Check the printer is on and the Wi-Fi dongle is fully inserted."
          : "If this printer's Soft AP has a password, ask your owner to save it on the printer (decision 47). Site Wi-Fi / Ethernet printers can be checked without any Soft AP password.";
        throw new Error(`${(e as Error).message} ${hint}`);
      }
    }
    return { host: SOFT_AP_IP, joined: ssid, home: home !== ssid ? home : null };
  }
  let host = p.ipAddress;
  if (!host || !(await native.portOpen(host, 25001, 900))) {
    host = await findIpForMac(p.mac);
    if (!host) throw new Error("Couldn't find this printer on the network. Check it's on, and ask your IT to reserve its IP for its MAC.");
    if (host !== p.ipAddress) void api.console.update(p.id, { ipAddress: host }).catch(() => undefined);
  }
  return { host, joined: null, home: null };
}

export function ConsolePage() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["console"], queryFn: () => api.console.list(), refetchInterval: 30_000 });
  const [sel, setSel] = useState<string | null>(null);
  const [live, setLive] = useState<Record<string, PrinterSnapshot>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [backTo, setBackTo] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [scan, setScan] = useState<ScanResult[] | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const printers = list.data?.printers ?? [];
  const selected = printers.find((p) => p.id === sel) ?? null;

  async function check(p: ConsolePrinter) {
    setBusy(p.id);
    setError(null);
    try {
      const r = await reach(p);
      if (r.home) setBackTo(r.home);
      const snap = await anser.snapshot(r.host);
      setLive((s) => ({ ...s, [p.id]: snap }));
      await api.console.snapshots([{ printerId: p.id, snapshot: snap }]);
      // API enum is "status" (not "check") — log read-only status only.
      await api.console.commands([{ printerId: p.id, command: "status", network: r.joined ?? "site", device: "desktop", result: snap.reachable ? "ok" : "error", at: new Date().toISOString() }]).catch(() => undefined);
      void qc.invalidateQueries({ queryKey: ["console"] });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  /** Site Wi-Fi / Ethernet only — no Soft AP join, no Soft AP password. */
  async function checkSiteNetwork() {
    for (const p of printers.filter(isSiteNetwork)) await check(p);
  }

  /** Soft AP printers after site ones. Open Soft AP works without a stored password. */
  async function checkAll() {
    await checkSiteNetwork();
    for (const p of printers.filter((p) => p.connectionType === "printer_wifi")) await check(p);
  }

  const siteCount = printers.filter(isSiteNetwork).length;
  const softApCount = printers.filter((p) => p.connectionType === "printer_wifi").length;

  async function openConsole(p: ConsolePrinter) {
    setBusy(p.id);
    setError(null);
    try {
      const r = await reach(p);
      if (r.home) setBackTo(r.home);
      await native.openWebConsole(`http://${r.host}/`, `${p.name} — Web Console`);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  async function backToSite() {
    if (!backTo) return;
    await native.wifiRestore(backTo).catch(setError);
    setBackTo(null);
  }

  const remove = useMutation({
    mutationFn: (id: string) => api.console.remove(id),
    onSuccess: () => {
      setSel(null);
      void qc.invalidateQueries({ queryKey: ["console"] });
    },
  });

  return (
    <>
      <Header title="Printers" sub="Your saved printers, on every device. Status checks run on this PC's network — nothing in the cloud can start or stop a printer. Site Wi-Fi / Ethernet needs no Soft AP password.">
        {backTo && (
          <button className="btn" onClick={backToSite}>
            Back to {backTo}
          </button>
        )}
        <button
          className="btn"
          onClick={async () => {
            setError(null);
            setScan(null);
            try {
              setScan(await scanNetwork());
            } catch (e) {
              setError(e);
            }
          }}
        >
          Scan this network
        </button>
        <button className="btn" disabled={!siteCount || !!busy} onClick={() => void checkSiteNetwork()} title="Read-only status on site Wi-Fi / Ethernet — no Soft AP password">
          {busy ? "…" : `Check site (${siteCount})`}
        </button>
        <button className="btn" disabled={!printers.length || !!busy} onClick={() => void checkAll()}>
          Check all
        </button>
        {list.data?.canManage && (
          <button className="btn primary" onClick={() => setAdding(true)}>
            Add printer
          </button>
        )}
      </Header>

      {softApCount > 0 && (
        <p className="muted small" style={{ marginTop: -8 }}>
          {softApCount} printer{softApCount === 1 ? "" : "s"} on Printer Wi-Fi (NEX-…). Open Soft AP needs no password; if a password is set, the owner saves it once. Until then, use last status from a Site Gateway or Check site for LAN printers.
        </p>
      )}

      <Problem error={error ?? list.error} />

      {scan && <ScanResults found={scan} saved={printers} canManage={!!list.data?.canManage} onClose={() => setScan(null)} />}
      {adding && <AddPrinter onClose={() => setAdding(false)} />}

      <Card>
        {printers.length === 0 ? (
          <EmptyState title="No printers saved yet">Use Scan this network, or Add printer and type the MAC from the label or the NEX-… Wi-Fi name.</EmptyState>
        ) : (
          <table className="list">
            <thead>
              <tr>
                <th>Printer</th>
                <th>MAC</th>
                <th>Site / line</th>
                <th>Connection</th>
                <th>Status</th>
                <th>Ink</th>
                <th>Last checked</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {printers.map((p) => {
                const snap = live[p.id];
                const status = snap ? deriveStatus(snap) : p.status;
                return (
                  <tr key={p.id} className={sel === p.id ? "sel" : ""} onClick={() => setSel(p.id)}>
                    <td>
                      <b>{p.name}</b>
                      <div className="small muted">
                        {p.model ?? "ANSER"} {p.serial ? `· ${p.serial}` : ""}
                      </div>
                    </td>
                    <td className="mono">{p.mac}</td>
                    <td>{[p.siteName, p.line].filter(Boolean).join(" / ") || "—"}</td>
                    <td className="small">{CONN_LABEL[p.connectionType]}</td>
                    <td>
                      <StatusPill status={status} />
                      {(snap ? alarmText(snap) : p.alarmText) && <div className="small muted">{snap ? alarmText(snap) : p.alarmText}</div>}
                    </td>
                    <td>
                      <InkBars levels={snap?.inkPercent ?? p.inkPercent} />
                    </td>
                    <td className="small">
                      {ago(snap?.checkedAt ?? p.lastCheckedAt)}
                      {!snap && p.checkedBy && <div className="muted">by {p.checkedBy === "gateway" ? "Site Gateway" : p.checkedBy}</div>}
                    </td>
                    <td>
                      <div className="row" style={{ justifyContent: "flex-end" }}>
                        <button className="btn" disabled={busy === p.id} onClick={(e) => (e.stopPropagation(), void check(p))}>
                          {busy === p.id ? "…" : "Check"}
                        </button>
                        <button className="btn" disabled={busy === p.id} onClick={(e) => (e.stopPropagation(), void openConsole(p))}>
                          Web Console
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      {selected && (
        <Detail
          p={selected}
          snap={live[selected.id] ?? selected.lastSnapshot}
          canManage={!!list.data?.canManage}
          onAskRemove={() => setConfirmRemove(selected.id)}
        />
      )}
      <ConfirmDialog
        open={!!confirmRemove}
        title="Remove printer?"
        body="This removes the printer from the shared list on every device for this business. It does not unregister the equipment."
        confirmLabel="Remove"
        danger
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => {
          if (confirmRemove) remove.mutate(confirmRemove);
          setConfirmRemove(null);
        }}
      />
    </>
  );
}

function Detail({ p, snap, canManage, onAskRemove }: { p: ConsolePrinter; snap: PrinterSnapshot | null; canManage: boolean; onAskRemove: () => void }) {
  const history = useQuery({ queryKey: ["console-history", p.id], queryFn: () => api.console.history(p.id, 7) });
  const [ticket, setTicket] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const alarms = snap ? alarmText(snap) : p.alarmText;

  async function reportProblem() {
    setBusy("support");
    setErr(null);
    try {
      const r = await api.support.create({
        problemType: "printer",
        urgency: "normal",
        description: `Desktop report for ${p.name} (${p.mac})${alarms ? ` — ${alarms}` : ""}`,
        consolePrinterId: p.id,
        equipmentId: p.equipmentId ?? undefined,
        errorCode: alarms ?? undefined,
      });
      setTicket(r.ticketNo);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(null);
    }
  }

  async function reorderInk() {
    setBusy("ink");
    setErr(null);
    try {
      await api.team.create({
        type: "ink",
        title: `Ink for ${p.name}`,
        consolePrinterId: p.id,
        equipmentId: p.equipmentId ?? undefined,
        urgency: "normal",
        description: alarms ? `Alarm: ${alarms}` : "Ink reorder from desktop Printer Console",
      });
      setTicket("Team request created");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid2" style={{ marginTop: 16 }}>
      <Card title={p.name} right={canManage && <button type="button" className="btn danger" onClick={onAskRemove}>Remove</button>}>
        <table className="list">
          <tbody>
            <tr><td className="muted">MAC</td><td className="mono">{p.mac}</td></tr>
            <tr><td className="muted">Printer Wi-Fi name</td><td className="mono">{ssidForMac(p.mac)}</td></tr>
            <tr><td className="muted">IP address</td><td className="mono">{p.connectionType === "printer_wifi" ? `${SOFT_AP_IP} (on its own Wi-Fi)` : p.ipAddress ?? "found by MAC when checked"}</td></tr>
            <tr><td className="muted">Firmware</td><td>{snap?.firmware ?? p.firmware ?? "—"}{p.firmwareUpdateAvailable && <span className="pill printing" style={{ marginLeft: 8 }}>{p.firmwareUpdateAvailable} available</span>}</td></tr>
            <tr><td className="muted">Current message</td><td>{snap?.currentMessageNo != null ? `#${snap.currentMessageNo}` : "—"}</td></tr>
            <tr><td className="muted">Alarm</td><td>{alarms ?? "—"}</td></tr>
            <tr><td className="muted">Printing stations</td><td>{snap?.printingStations ?? "—"}</td></tr>
            <tr><td className="muted">Line speed</td><td>{snap?.lineSpeedMpm != null ? `${snap.lineSpeedMpm} m/min` : "—"}</td></tr>
            <tr><td className="muted">Print count</td><td>{snap?.printCount?.toLocaleString("en-AU") ?? "—"}</td></tr>
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 12 }}>
          <a className="btn" href={`${WEB_URL}/downloads?q=${encodeURIComponent(p.model ?? "manual")}`}>View manuals</a>
          <a className="btn" href={`${WEB_URL}/account/printers`}>View firmware</a>
          <button type="button" className="btn" disabled={!!busy} onClick={() => void reorderInk()}>{busy === "ink" ? "…" : "Reorder ink"}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => void reportProblem()}>{busy === "support" ? "…" : "Report a problem"}</button>
        </div>
        {ticket && <div className="note" style={{ marginTop: 10 }}>{ticket}</div>}
        <Problem error={err} />
      </Card>
      <Card title="Last 7 days">
        {history.isLoading ? <p className="muted">Loading…</p> : <p className="muted small">{(history.data?.status.length ?? 0).toLocaleString()} status checks · {(history.data?.commands.length ?? 0).toLocaleString()} actions logged</p>}
        <p className="small muted">Start and stop printing stay on the printer, the tablet running NexLink, or Xonnect on site. This app only reads status — it never sends start/stop commands.</p>
      </Card>
    </div>
  );
}

function AddPrinter({ onClose, prefill }: { onClose: () => void; prefill?: Partial<{ mac: string; ip: string; serial: string; model: string }> }) {
  const qc = useQueryClient();
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites() });
  const [name, setName] = useState("");
  const [macText, setMacText] = useState(prefill?.mac ?? "");
  const [conn, setConn] = useState<ConnectionType>(prefill?.ip ? "site_wifi" : "printer_wifi");
  const [ip, setIp] = useState(prefill?.ip ?? "");
  const [siteId, setSiteId] = useState("");
  const [lineId, setLineId] = useState("");
  const [pw, setPw] = useState("");
  const mac = useMemo(() => normaliseMac(macText) ?? extractMacFromText(macText), [macText]);
  const lines = sites.data?.find((s) => s.id === siteId)?.lines ?? [];

  const save = useMutation({
    mutationFn: () =>
      api.console.add({
        name: name.trim(),
        mac: mac!,
        connectionType: conn,
        ipAddress: conn === "printer_wifi" ? undefined : ip || undefined,
        siteId: siteId || undefined,
        lineId: lineId || undefined,
        wifiPassword: conn === "printer_wifi" && pw ? pw : undefined,
        serial: prefill?.serial,
        model: prefill?.model,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["console"] });
      onClose();
    },
  });

  return (
    <Card title="Add a printer" right={<button className="btn" onClick={onClose}>Cancel</button>}>
      <div className="grid3">
        <Field label="Name (what your team calls it)">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Line 2 — cartons" />
        </Field>
        <Field label="MAC address or Wi-Fi name" hint={mac ? `MAC ${mac} · Wi-Fi ${ssidForMac(mac)}` : "From the label, the Web Console, or the NEX-… Wi-Fi name"}>
          <input value={macText} onChange={(e) => setMacText(e.target.value)} placeholder="NEX-A1B2C3D4E5F6" className="mono" />
        </Field>
        <Field label="How it's connected">
          <select value={conn} onChange={(e) => setConn(e.target.value as ConnectionType)}>
            {Object.entries(CONN_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        {conn !== "printer_wifi" ? (
          <Field label="IP address (optional)" hint="Leave blank and the app finds it by MAC.">
            <input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.50" className="mono" />
          </Field>
        ) : (
          <Field label="Printer Wi-Fi password (optional)" hint="Leave blank for open Soft AP (common). Only needed if the printer Wi-Fi has a password — stored encrypted, never a Xonnect/Net Commander key.">
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" />
          </Field>
        )}
        <Field label="Site">
          <select value={siteId} onChange={(e) => (setSiteId(e.target.value), setLineId(""))}>
            <option value="">—</option>
            {sites.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Production line">
          <select value={lineId} onChange={(e) => setLineId(e.target.value)} disabled={!lines.length}>
            <option value="">—</option>
            {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" disabled={!mac || name.trim().length < 2 || save.isPending} onClick={() => save.mutate()}>
          Save printer
        </button>
        <Problem error={save.error} />
      </div>
    </Card>
  );
}

function ScanResults({ found, saved, canManage, onClose }: { found: ScanResult[]; saved: ConsolePrinter[]; canManage: boolean; onClose: () => void }) {
  const [adding, setAdding] = useState<ScanResult | null>(null);
  if (adding) return <AddPrinter prefill={{ mac: adding.mac, ip: adding.ip, serial: adding.serial }} onClose={() => setAdding(null)} />;
  return (
    <Card title={`Found ${found.length} ANSER printer${found.length === 1 ? "" : "s"} on this network`} right={<button className="btn" onClick={onClose}>Close</button>}>
      {found.length === 0 ? (
        <p className="muted">None answered. Printers on their own Wi-Fi (NEX-…) don't show here — add them by MAC. Check the PC and printers are on the same network and UDP 25002 isn't blocked.</p>
      ) : (
        <table className="list">
          <thead><tr><th>MAC</th><th>IP</th><th>Serial</th><th /></tr></thead>
          <tbody>
            {found.map((f) => {
              const already = saved.find((s) => normaliseMac(s.mac) === normaliseMac(f.mac));
              return (
                <tr key={f.mac || f.ip}>
                  <td className="mono">{f.mac || "—"}</td>
                  <td className="mono">{f.ip}</td>
                  <td>{f.serial || "—"}</td>
                  <td style={{ textAlign: "right" }}>
                    {already ? <span className="muted">Saved as {already.name}</span> : canManage && f.mac ? <button className="btn" onClick={() => setAdding(f)}>Save</button> : null}
                    <button className="btn" style={{ marginLeft: 8 }} onClick={() => void native.openWebConsole(`http://${f.ip}/`, `${f.ip} — Web Console`)}>Web Console</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}
