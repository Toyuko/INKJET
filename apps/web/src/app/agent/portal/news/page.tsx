"use client";
/** Published agent news from INKJETPRINT. */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Problem } from "@/components/ui";

function safeHref(link: string | null): string | null {
  if (!link) return null;
  try {
    const u = new URL(link, window.location.origin);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export default function AgentNewsPage() {
  const news = useQuery({ queryKey: ["agent-news"], queryFn: () => api.agents.news() });
  return (
    <>
      <PortalHead title="Agent news" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Updates for INKJETPRINT agents." />
      <Problem error={news.error} />
      {news.isLoading && <p className="muted">Loading…</p>}
      {news.data?.length === 0 && <div className="note">No news yet.</div>}
      <div style={{ display: "grid", gap: 16, maxWidth: 780 }}>
        {news.data?.map((n) => {
          const href = safeHref(n.link);
          return (
            <Card key={n.id} title={n.title} right={<span className="small muted">{date(n.publishedAt)}</span>}>
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{n.body}</p>
              {href && <p style={{ marginBottom: 0 }}><a href={href} target="_blank" rel="noopener noreferrer">Read more</a></p>}
            </Card>
          );
        })}
      </div>
    </>
  );
}
