/**
 * Xonnect, Net Commander, NexLink and firmware on the PC (v3 09.7).
 * Xonnect: the PC is checked automatically (no questions), the server runs the same check before it signs a link,
 * the 767 MB installer downloads with resume, then the app opens Xonnect at http://localhost:25100.
 * Licence keys are never stored in the app — they come from INKJETPRINT with the order.
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { openPath } from "@tauri-apps/plugin-opener";
import QRCode from "qrcode";
import { checkXonnectPc, CONTACT, NEXLINK, NET_COMMANDER, XONNECT, type PcSpecs, type XonnectEdition } from "@ijp/shared";
import { api, WEB_URL } from "../lib/api";
import { isAllowedDownloadUrl } from "../lib/download-policy";
import { isWindowsOnlySoftware } from "../lib/platform";
import { native, onDownloadProgress, type DownloadProgress } from "../lib/tauri";
import { Card, Field, Header, mb, Problem, ProgressBar } from "../components/ui";

function useDownload() {
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  useEffect(() => {
    const un = onDownloadProgress(setProgress);
    return () => void un.then((f) => f());
  }, []);
  return progress;
}

export function SoftwarePage() {
  return (
    <>
      <Header title="Xonnect & software" sub="ANSER PC software and printer firmware for registered owners. Checks run before anything downloads." />
      <Xonnect />
      <div className="grid2" style={{ marginTop: 16 }}>
        <NexLinkQr />
        <NetCommander />
      </div>
      <Firmware />
    </>
  );
}

function Xonnect() {
  const sys = useQuery({ queryKey: ["sysinfo"], queryFn: () => native.systemInfo(), staleTime: Infinity });
  const status = useQuery({ queryKey: ["xonnect-status"], queryFn: () => native.xonnectStatus(), refetchInterval: 10_000 });
  const [printers, setPrinters] = useState(1);
  const [edition, setEdition] = useState<XonnectEdition>("lite");
  const [path, setPath] = useState<string | null>(null);
  const progress = useDownload();

  const specs: PcSpecs | null = useMemo(
    () => (sys.data ? { os: sys.data.os, osVersion: sys.data.osVersion, is64Bit: sys.data.is64Bit, deviceType: "desktop", cpuName: sys.data.cpuName, logicalCpus: sys.data.logicalCpus, ramGb: sys.data.ramGb, freeDiskGb: sys.data.freeDiskGb } : null),
    [sys.data],
  );
  const local = specs ? checkXonnectPc(specs, printers, edition) : null;

  const server = useMutation({ mutationFn: () => api.software.xonnectCheck({ specs: specs!, printers, edition, checkedBy: "desktop_auto" }) });
  const download = useMutation({
    mutationFn: async () => {
      const url = server.data?.url;
      if (!url) throw new Error("No download link — run the check first.");
      if (!isAllowedDownloadUrl(url)) throw new Error("Download link rejected — only HTTPS links are allowed.");
      const p = await native.downloadFile(url, XONNECT.file);
      setPath(p);
      return p;
    },
  });

  const live = progress && progress.name.startsWith("Xonnect") ? progress : null;
  const notWindows = isWindowsOnlySoftware(sys.data?.os);

  return (
    <Card title={`ANSER Xonnect ${XONNECT.version}`} right={status.data?.running ? <span className="pill printing">Running on this PC</span> : status.data?.installed ? <span className="pill idle">Installed</span> : null}>
      <p className="muted" style={{ marginTop: 0 }}>
        Runs your ANSER printers from one Windows PC — messages, data and production records. Lite runs 1 printer, Plus up to 99, Pro more. Works with X1 {XONNECT.compatible.X1}, A1 {XONNECT.compatible.A1} and SPH {XONNECT.compatible.SPH} firmware or later.
      </p>

      {notWindows && (
        <div className="blocked" style={{ marginBottom: 12 }}>
          Xonnect is <b>Windows-only</b> ANSER software. This Mac can open manuals and show requirements, but the installer is not offered on macOS.
        </div>
      )}

      {status.data?.running ? (
        <div className="row">
          <button className="btn primary" onClick={() => void native.openWebConsole(status.data!.url, "Xonnect")}>Open Xonnect</button>
          <span className="small muted">Other devices on site open it at http://&lt;this PC's IP&gt;:{XONNECT.port}</span>
        </div>
      ) : (
        <div className="grid2">
          <div>
            <h2 style={{ fontSize: 14 }}>This PC</h2>
            {sys.isLoading && <p className="muted">Reading this PC…</p>}
            {sys.data && (
              <table className="list">
                <tbody>
                  <tr><td className="muted">Windows</td><td>{sys.data.longOsVersion || sys.data.os} {sys.data.is64Bit ? "64-bit" : "32-bit"}</td></tr>
                  <tr><td className="muted">Processor</td><td>{sys.data.cpuName} ({sys.data.logicalCpus} threads)</td></tr>
                  <tr><td className="muted">Memory</td><td>{sys.data.ramGb.toFixed(1)} GB</td></tr>
                  <tr><td className="muted">Free disk</td><td>{Math.floor(sys.data.freeDiskGb)} GB</td></tr>
                </tbody>
              </table>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              <Field label="Printers on Xonnect">
                <input type="number" min={1} max={500} value={printers} onChange={(e) => setPrinters(Math.max(1, Number(e.target.value) || 1))} style={{ width: 90 }} />
              </Field>
              <Field label="Edition">
                <select value={edition} onChange={(e) => setEdition(e.target.value as XonnectEdition)}>
                  <option value="lite">Lite (1 printer)</option>
                  <option value="plus">Plus (up to 99)</option>
                  <option value="pro">Pro</option>
                </select>
              </Field>
            </div>
          </div>
          <div>
            <h2 style={{ fontSize: 14 }}>Check</h2>
            {local && (
              <>
                <p className="small muted" style={{ marginTop: 0 }}>Needs {local.requiredRamGb} GB memory and {local.requiredDiskGb} GB free disk.</p>
                {local.problems.length > 0 ? (
                  <div className="err"><b>This PC can't run Xonnect yet</b><ul className="tight">{local.problems.map((p) => <li key={p}>{p}</li>)}</ul></div>
                ) : (
                  <div className="note"><b>This PC meets the requirements.</b></div>
                )}
                {local.warnings.length > 0 && <div className="warn" style={{ marginTop: 8 }}><ul className="tight">{local.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
              </>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              {!server.data?.url ? (
                <button type="button" className="btn primary" disabled={notWindows || !local?.passed || server.isPending} onClick={() => server.mutate()}>
                  {server.isPending ? "Checking…" : "Get Xonnect"}
                </button>
              ) : !path ? (
                <button type="button" className="btn primary" disabled={download.isPending} onClick={() => download.mutate()}>
                  {download.isPending ? "Downloading…" : `Download (${XONNECT.sizeMb} MB)`}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={() => void openPath(path)}>Run installer</button>
              )}
              {server.data?.manualUrl && <a href={server.data.manualUrl} target="_blank" rel="noreferrer">User manual</a>}
            </div>
            {server.data?.locked && <div className="warn" style={{ marginTop: 8 }}>{server.data.locked}</div>}
            {!server.data?.locked && server.isSuccess && !server.data?.url && (
              <div className="blocked" style={{ marginTop: 8 }}>
                <b>BLOCKED:</b> Genuine Xonnect installer bytes are not available from the server yet. No placeholder installer was created.
              </div>
            )}
            {server.data?.offer && <p className="small">{server.data.offer}</p>}
            {live && !live.done && (
              <div style={{ marginTop: 10 }}>
                <ProgressBar received={live.received} total={live.total} />
                <p className="small muted">{mb(live.received)}{live.total ? ` of ${mb(live.total)}` : ""} — if it drops, press Download again and it carries on.</p>
              </div>
            )}
            {path && <p className="small muted">Saved to {path}. Install to {XONNECT.defaultInstallDir} (the default), then allow the Xonnect service through the firewall on TCP {XONNECT.port}. Your licence key comes from INKJETPRINT with your order.</p>}
            <Problem error={server.error ?? download.error} />
          </div>
        </div>
      )}
    </Card>
  );
}

function NexLinkQr() {
  const [img, setImg] = useState<string | null>(null);
  const url = `${WEB_URL}/nexlink`;
  useEffect(() => void QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#141414", light: "#ffffff" } }).then(setImg), [url]);
  return (
    <Card title="ANSER NexLink for the tablet">
      <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
        {img && <img className="qr" src={img} alt="QR code to get NexLink on the tablet" />}
        <div>
          <p style={{ marginTop: 0 }}>NexLink runs on Android tablets, not PCs or iPhones. Scan this with the tablet's camera and it gets the right version:</p>
          <ul className="tight small">
            <li><b>NexLink {NEXLINK.v2.version}</b> (64-bit) — Android 13 or later. Recommended.</li>
            <li><b>NexLink {NEXLINK.v1.version}</b> (32-bit) — older tablets only.</li>
          </ul>
          <p className="small muted">The server re-checks compatibility before signing a download link. On Android, allow Install unknown apps for your browser if prompted. This desktop app does not request install permissions.</p>
          <div className="blocked" style={{ marginTop: 8 }}>
            If the tablet shows <b>BLOCKED</b>, the genuine NexLink package is not hosted yet — no unsigned or altered file is offered.
          </div>
        </div>
      </div>
    </Card>
  );
}

function NetCommander() {
  const status = useQuery({ queryKey: ["netcommander"], queryFn: () => native.netCommanderStatus() });
  const progress = useDownload();
  const [path, setPath] = useState<string | null>(null);
  const sys = useQuery({ queryKey: ["sysinfo"], queryFn: () => native.systemInfo(), staleTime: Infinity });
  const get = useMutation({
    mutationFn: async () => {
      const r = await api.software.netCommander("windows");
      if (!r.ok || !r.url) throw new Error(r.message ?? "Net Commander download is BLOCKED — genuine installer not available.");
      if (!isAllowedDownloadUrl(r.url)) throw new Error("Download link rejected — only HTTPS links are allowed.");
      const p = await native.downloadFile(r.url, NET_COMMANDER.file);
      setPath(p);
    },
  });
  const live = progress && progress.name.startsWith("NetCommander") && !progress.done ? progress : null;
  const notWindows = isWindowsOnlySoftware(sys.data?.os);
  return (
    <Card title="ANSER Net Commander" right={status.data?.installed ? <span className="pill printing">Installed</span> : null}>
      <p style={{ marginTop: 0 }}>PC software for the {NET_COMMANDER.forModels.join(", ")}. Windows only. U2 status monitoring in INKJETPRINT is limited to what the shared U2 protocol support covers — do not assume full SPH-style monitoring.</p>
      {notWindows && <div className="blocked">Net Commander is not a macOS application.</div>}
      {status.data?.detail && <p className="small muted">{status.data.detail}</p>}
      <div className="row">
        {!path ? (
          <button type="button" className="btn" disabled={notWindows || get.isPending} onClick={() => get.mutate()}>{get.isPending ? "Downloading…" : status.data?.installed ? "Download again" : "Download"}</button>
        ) : (
          <button type="button" className="btn primary" onClick={() => void openPath(path)}>Run installer</button>
        )}
      </div>
      {live && <div style={{ marginTop: 10 }}><ProgressBar received={live.received} total={live.total} /></div>}
      <p className="small muted">The installation key comes from INKJETPRINT. It's never stored in this app. Only registered U2 PRO-S owners receive a signed link.</p>
      <Problem error={get.error} />
    </Card>
  );
}

function Firmware() {
  const fw = useQuery({ queryKey: ["firmware"], queryFn: () => api.software.firmware() });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  return (
    <Card title="Printer firmware">
      <div className="warn" style={{ marginBottom: 10 }}>Only update firmware if INKJETPRINT has asked you to, or a new feature needs it. Call us on {CONTACT.supportPhone} before updating if you're not sure.</div>
      <table className="list">
        <tbody>
          {fw.data?.map((f) => (
            <tr key={f.family}>
              <td><b>{f.label}</b><div className="small muted">Guide: {f.guide}</div></td>
              <td style={{ textAlign: "right" }}>
                {f.locked ? (
                  <span className="small muted">Register a printer of this model to download</span>
                ) : (
                  <button
                    className="btn"
                    disabled={busy === f.family}
                    onClick={async () => {
                      setBusy(f.family);
                      setError(null);
                      try {
                        const { url } = await api.software.firmwareLink(f.family);
                        await native.downloadFile(url, decodeURIComponent(new URL(url).pathname.split("/").pop() ?? `${f.family}-firmware.bin`));
                      } catch (e) {
                        setError(e);
                      } finally {
                        setBusy(null);
                      }
                    }}
                  >
                    {busy === f.family ? "Downloading…" : "Download"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Problem error={error ?? fw.error} />
    </Card>
  );
}
