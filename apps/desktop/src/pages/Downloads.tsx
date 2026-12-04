/** Manuals, brochures, guides and software for this business — the same library as the phone app (plan 10.x). */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { openPath } from "@tauri-apps/plugin-opener";
import type { DownloadItem } from "@ijp/shared";
import { api } from "../lib/api";
import { native, onDownloadProgress, type DownloadProgress } from "../lib/tauri";
import { Card, Header, mb, Problem } from "../components/ui";

export function DownloadsPage() {
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const list = useQuery({ queryKey: ["downloads", q, section], queryFn: () => api.downloads.list({ q: q || undefined, section: section || undefined }) });
  const [done, setDone] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const un = onDownloadProgress(setProgress);
    return () => void un.then((f) => f());
  }, []);

  const sections = [...new Set(((list.data ?? []) as DownloadItem[]).map((d) => d.section))].sort();
  const grouped: Record<string, DownloadItem[]> = {};
  for (const d of (list.data ?? []) as DownloadItem[]) (grouped[d.section] ??= []).push(d);

  async function get(d: DownloadItem) {
    setBusy(d.id);
    setError(null);
    try {
      const link = await api.downloads.link(d.id);
      const path = await native.downloadFile(link.url, link.fileName);
      setDone((s) => ({ ...s, [d.id]: path }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Header title="Downloads" sub="Manuals, brochures, quick-start guides and software. Locked items open once you register that printer.">
        <input className="btn" style={{ width: 240, cursor: "text" }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="btn" value={section} onChange={(e) => setSection(e.target.value)}>
          <option value="">All sections</option>
          {sections.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Header>
      <Problem error={error ?? list.error} />
      {Object.entries(grouped).map(([sec, items]) => (
        <Card key={sec} title={sec}>
          <table className="list">
            <tbody>
              {items.map((d) => (
                <tr key={d.id}>
                  <td>
                    <b>{d.title}</b>
                    <div className="small muted">{[d.product, d.fileType.toUpperCase(), d.sizeMb ? `${d.sizeMb} MB` : null, d.updatedLabel].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td style={{ textAlign: "right", width: 220 }}>
                    {d.locked ? (
                      <span className="small muted">{d.lockReason ?? "Locked"}</span>
                    ) : done[d.id] ? (
                      <button className="btn" onClick={() => void openPath(done[d.id]!)}>Open</button>
                    ) : (
                      <button className="btn" disabled={busy === d.id} onClick={() => void get(d)}>
                        {busy === d.id ? (progress?.total ? `${Math.round((progress.received / progress.total) * 100)}%` : progress ? mb(progress.received) : "…") : "Download"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
      {list.data?.length === 0 && <Card><p className="muted">Nothing matches.</p></Card>}
    </>
  );
}
