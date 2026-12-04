/** Iframe-friendly shell for agent website kit. No site chrome; framing allowed via next.config headers. */
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "ANSER coding and marking",
  robots: { index: false, follow: false },
  other: {
    // Hint for crawlers / embed hosts; CSP frame-ancestors is set in next.config.
    "x-robots-tag": "noindex, nofollow",
  },
};

export default function EmbedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="embed-root" style={{ minHeight: "100%", background: "#fff", color: "var(--ink)" }}>
      {children}
    </div>
  );
}
