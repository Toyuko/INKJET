"use client";
/** Agent website kit: no-price product showcase iframe, embed code, referral link and the rules for using them. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PortalHead } from "@/components/PortalShell";
import { Card, Problem } from "@/components/ui";

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export default function WebsiteKitPage() {
  const kit = useQuery({ queryKey: ["website-kit"], queryFn: () => api.websiteKit.get() });
  const k = kit.data;
  const [preview, setPreview] = useState(false);
  return (
    <>
      <PortalHead title="Website kit" back={{ href: "/agent/portal", label: "Dashboard" }} sub="A product showcase for your own site. It never shows prices, and enquiries come through as your leads." />
      <Problem error={kit.error} />
      {kit.isLoading && <p className="muted">Loading…</p>}
      {k && (
        <div style={{ display: "grid", gap: 16 }}>
          <Card title="Rules for using the kit">
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
              {k.rules.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </Card>
          <Card title="Embed code" right={<Copy text={k.iframe} />}>
            <div className="portal-code mono">{k.iframe}</div>
          </Card>
          <Card title="Your tracked links" right={<a className="btn sm" href={k.previewUrl} target="_blank" rel="noopener noreferrer">Open showcase</a>}>
            <p className="small muted" style={{ marginTop: 0 }}>Showcase page</p>
            <div className="row" style={{ marginBottom: 12 }}><div className="portal-code mono" style={{ flex: 1 }}>{k.previewUrl}</div><Copy text={k.previewUrl} /></div>
            <p className="small muted" style={{ marginTop: 0 }}>Referral link (sign-ups are attributed to you)</p>
            <div className="row"><div className="portal-code mono" style={{ flex: 1 }}>{k.link}</div><Copy text={k.link} /></div>
          </Card>
          <Card title="Preview" right={<button className="btn sm" onClick={() => setPreview((v) => !v)}>{preview ? "Hide preview" : "Show preview"}</button>}>
            {preview ? (
              <iframe src={k.previewUrl} title="Website kit preview" style={{ width: "100%", minHeight: 640, border: "1px solid var(--line)", borderRadius: 8 }} />
            ) : (
              <p className="small muted" style={{ margin: 0 }}>Loading the preview counts as a view on your showcase link, so it only loads when you ask for it.</p>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
