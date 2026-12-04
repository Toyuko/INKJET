import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHero, StoreButtons } from "@/components/site";
import { listDownloadCatalogue, listPublicDocuments } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Downloads",
  description:
    "INKJETPRINT care guides, brochures, manuals, firmware and software. Public titles are listed here; file delivery requires sign-in.",
  alternates: { canonical: "/downloads" },
  openGraph: {
    title: "Downloads · INKJETPRINT",
    description: "Care guides, brochures, manuals and software for ANSER coding systems.",
  },
};

const BUCKET_META = [
  {
    key: "guides" as const,
    title: "Product guides",
    lead: "Care guides and catalogue materials approved for customer access.",
  },
  {
    key: "brochures" as const,
    title: "Product brochures",
    lead: "INKJETPRINT-branded product brochures. Open from the app after sign-in.",
  },
  {
    key: "manuals" as const,
    title: "User manuals",
    lead: "Installation and user manuals for registered printer owners.",
  },
  {
    key: "technical" as const,
    title: "Technical documents",
    lead: "Integration notes, protocols and safety data where marked for customers.",
  },
  {
    key: "firmware" as const,
    title: "Firmware",
    lead: "Firmware packages for registered models — never linked as open public files.",
  },
  {
    key: "software" as const,
    title: "Software",
    lead: "NexLink and related software packages delivered through signed storage.",
  },
];

export default function DownloadsPage() {
  const publicDocs = listPublicDocuments();
  const buckets = listDownloadCatalogue();

  return (
    <Page>
      <PageHero
        eyebrow="Resources"
        title="Downloads"
        lead="Titles below come from the verified document catalogue. We only list public-safe materials and never invent download URLs or expose private agent packs."
        actions={
          <>
            <Link className="btn primary" href="/sign-in">Sign in for full library</Link>
            <Link className="btn" href="/nexlink">NexLink help</Link>
            <Link className="btn" href="/products">Browse products</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <h2>Desktop and mobile apps</h2>
          <p className="lead">Install the INKJETPRINT app for downloads tied to your registered printers.</p>
          <StoreButtons />

          <h2 style={{ marginTop: 40 }}>Open public documents</h2>
          <p className="lead">These are marked Public in the seed catalogue. File bytes still use signed delivery after sign-in on this preview.</p>
          {publicDocs.length === 0 ? (
            <p className="muted">No public documents are marked in the seed catalogue for open listing.</p>
          ) : (
            <div className="card" style={{ marginTop: 12 }}>
              <table className="list">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title</th>
                    <th>Section</th>
                    <th>Access</th>
                  </tr>
                </thead>
                <tbody>
                  {publicDocs.map((d) => (
                    <tr key={d.code}>
                      <td className="mono">{d.code}</td>
                      <td>{d.title}</td>
                      <td className="small muted">{d.section}</td>
                      <td className="small muted">{d.accessRule}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted" style={{ marginTop: 12 }}>
                No direct file URLs are published here. That keeps private object storage and agent packs offline.
              </p>
            </div>
          )}

          {BUCKET_META.map((bucket) => {
            const items = buckets[bucket.key];
            if (!items.length) return null;
            return (
              <div key={bucket.key} style={{ marginTop: 40 }}>
                <h2>{bucket.title}</h2>
                <p className="lead">{bucket.lead}</p>
                <div className="download-grid">
                  {items.map((d) => (
                    <div className="download-card" key={d.code}>
                      <span className="pill">{d.accessRule}</span>
                      <h3>{d.title}</h3>
                      <p className="small muted">{d.section}</p>
                      <p className="mono small">{d.code}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="note" style={{ marginTop: 40 }}>
            Agent onboarding packs, unbranded ANSER brochures, distributor training and internal sales manuals are intentionally omitted from this page.
          </div>
        </div>
      </section>
    </Page>
  );
}
