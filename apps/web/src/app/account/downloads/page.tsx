"use client";
/** Authenticated downloads. Files are delivered through short-lived signed links from the API; locked items say why. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { DownloadItem } from "@ijp/shared";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Problem } from "@/components/ui";

export default function DownloadsPortalPage() {
  const { ready } = useMe("/account/downloads");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const items = useQuery({ queryKey: ["downloads", search], queryFn: () => api.downloads.list({ q: search || undefined }), enabled: ready });
  const [busyId, setBusyId] = useState<string | null>(null);
  const open = useMutation({
    mutationFn: async (id: string) => {
      setBusyId(id);
      return api.downloads.link(id);
    },
    onSuccess: (r) => {
      // Signed storage URL; the browser downloads it (or opens it) without leaving this page for attachments.
      window.location.assign(r.url);
    },
    onSettled: () => setBusyId(null),
  });

  const groups = new Map<string, DownloadItem[]>();
  for (const i of items.data ?? []) groups.set(i.section, [...(groups.get(i.section) ?? []), i]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setSearch(q.trim());
  }

  return (
    <>
      <PortalHead title="Downloads" back={{ href: "/account", label: "Account" }} sub="Manuals, guides, firmware and software available to your account. Links expire after a short time — open the file again if one stops working." />
      {!ready ? (
        <div className="note">Downloads are available once your business account is approved.</div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          <form className="search-bar" onSubmit={submit} style={{ marginBottom: 0 }}>
            <input aria-label="Search downloads" placeholder="Search downloads" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn">Search</button>
          </form>
          <Problem error={items.error ?? open.error} />
          {items.isLoading && <p className="muted">Loading…</p>}
          {items.data?.length === 0 && <div className="note">Nothing matches{search ? ` “${search}”` : ""}. Firmware and some manuals only unlock for registered printer models.</div>}
          {[...groups.entries()].map(([section, list]) => (
            <Card key={section} title={label(section)}>
              <div className="download-grid">
                {list.map((d) => (
                  <div key={d.id} className="download-card">
                    <h3>{d.title}</h3>
                    <p className="small muted" style={{ margin: 0 }}>
                      {[d.product, d.fileType?.toUpperCase(), d.sizeMb != null ? `${d.sizeMb} MB` : null, d.updatedLabel].filter(Boolean).join(" · ")}
                    </p>
                    {d.locked ? (
                      <p className="small" style={{ margin: 0 }}><b>Locked.</b> {d.lockReason ?? "Not available for your account."}</p>
                    ) : (
                      <button className="btn sm primary" disabled={busyId === d.id} onClick={() => open.mutate(d.id)}>
                        {busyId === d.id ? "Preparing…" : "Download"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
