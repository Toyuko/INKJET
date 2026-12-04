import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHero, StoreButtons } from "@/components/site";
import { listBrochureTitles, listPublicDocuments } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Downloads",
  description: "INKJETPRINT care guides, brochures and software downloads. Signed-in customers get the full library in the app.",
  alternates: { canonical: "/downloads" },
};

export default function DownloadsPage() {
  const publicDocs = listPublicDocuments();
  const brochures = listBrochureTitles();

  return (
    <Page>
      <PageHero
        eyebrow="Resources"
        title="Downloads"
        lead="Public care materials are listed below. Brochures and software packages for registered owners are delivered through the signed-in app and portal — not as open file links on this preview."
        actions={
          <>
            <Link className="btn primary" href="/sign-in">Sign in for full library</Link>
            <Link className="btn" href="/nexlink">NexLink help</Link>
          </>
        }
      />
      <section className="section">
        <div className="wrap">
          <h2>Desktop and mobile apps</h2>
          <p className="lead">Install the INKJETPRINT app for downloads tied to your registered printers.</p>
          <StoreButtons />

          <h2 style={{ marginTop: 40 }}>Public documents</h2>
          {publicDocs.length === 0 ? (
            <p className="muted">No public documents are marked in the seed catalogue for open listing.</p>
          ) : (
            <div className="card" style={{ marginTop: 12 }}>
              <table className="list">
                <thead>
                  <tr><th>Code</th><th>Title</th><th>Section</th></tr>
                </thead>
                <tbody>
                  {publicDocs.map((d) => (
                    <tr key={d.code}>
                      <td className="mono">{d.code}</td>
                      <td>{d.title}</td>
                      <td className="small muted">{d.section}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted" style={{ marginTop: 12 }}>
                File delivery uses signed storage URLs after sign-in. This page lists titles only so we never expose private object storage.
              </p>
            </div>
          )}

          <h2 style={{ marginTop: 40 }}>Brochures (registered access)</h2>
          <p className="lead">Brochure titles from the verified document seed. Open them from the app after you sign in.</p>
          <div className="features">
            {brochures.slice(0, 12).map((d) => (
              <div className="feature" key={d.code}>
                <h3 style={{ fontSize: 14 }}>{d.title}</h3>
                <p>{d.accessRule}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </Page>
  );
}
