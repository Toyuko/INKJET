/** Manuals, brochures, guides and software for this business — the same library as the phone app (plan 10.x). */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { openPath, revealItemInDir } from "@tauri-apps/plugin-opener";
import type { DownloadItem } from "@ijp/shared";
import { api } from "../lib/api";
import { isAllowedDownloadUrl } from "../lib/download-policy";
import { native, onDownloadProgress, type DownloadProgress } from "../lib/tauri";
import { Card, EmptyState, Header, mb, Problem, ProgressBar } from "../components/ui";

export function DownloadsPage() {
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const list = useQuery({ queryKey: ["downloads", q, section], queryFn: () => api.downloads.list({ q: q || undefined, section: section || undefined }) });
  const [done, setDone] = useState<Record<string, { path: string; sha256?: string }>>({});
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
      if (!isAllowedDownloadUrl(link.url)) throw new Error("Download link rejected — only HTTPS (or local API) links are allowed.");
      const path = await native.downloadFile(link.url, link.fileName);
      let sha256: string | undefined;
      try {
        sha256 = await native.sha256File(path);
      } catch {
        /* hash is best-effort when the file is still locked on some hosts */
      }
      setDone((s) => ({ ...s, [d.id]: { path, sha256 } }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Header title="Downloads" sub="Manuals, brochures, quick-start guides and software. Locked items open once you register that printer. Resume is automatic if a download drops.">
        <input className="btn" style={{ width: 240, cursor: "text" }} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search downloads" />
        <select className="btn" value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section">
          <option value="">All sections</option>
          {sections.map((s) => (
            <option key={s}>{s}</option>
          ))}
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
                    {busy === d.id && progress && !progress.done && (
                      <div style={{ marginTop: 8, maxWidth: 280 }}>
                        <ProgressBar received={progress.received} total={progress.total} />
                        <div className="small muted">
                          {mb(progress.received)}
                          {progress.total ? ` of ${mb(progress.total)}` : ""} — if it drops, press Download again to resume.
                        </div>
                      </div>
                    )}
                    {done[d.id]?.sha256 && <div className="small mono muted">SHA-256 {done[d.id]!.sha256!.slice(0, 16)}…</div>}
                  </td>
                  <td style={{ textAlign: "right", width: 260 }}>
                    {d.locked ? (
                      <span className="small muted">{d.lockReason ?? "Locked"}</span>
                    ) : done[d.id] ? (
                      <div className="row" style={{ justifyContent: "flex-end" }}>
                        <button type="button" className="btn primary" onClick={() => void openPath(done[d.id]!.path)}>
                          Open
                        </button>
                        <button type="button" className="btn" onClick={() => void revealItemInDir(done[d.id]!.path)}>
                          Reveal
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn" disabled={busy === d.id} onClick={() => void get(d)}>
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
      {list.data?.length === 0 && (
        <Card>
          <EmptyState title="Nothing matches">Try another search, or clear the section filter.</EmptyState>
        </Card>
      )}
    </>
  );
}
