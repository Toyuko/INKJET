/** Shared links (brochure or product) sent by a customer, agent or staff member. Never shows prices. */
import { redirect } from "next/navigation";
import { Page, StoreButtons } from "@/components/site";
import { publicGet } from "@/lib/server";

type Props = { params: Promise<{ code: string }> };

export default async function Shared({ params }: Props) {
  const { code } = await params;
  const s = await publicGet<{ targetType: string; targetId: string }>(`/v1/share/${encodeURIComponent(code)}`, 0);
  if (s?.targetType === "product") redirect(`/p/${s.targetId}`);
  return (
    <Page>
      <div className="narrow">
        <div className="card">
          {s ? (
            <>
              <h1 style={{ marginTop: 0, fontSize: 24 }}>Someone shared a document with you</h1>
              <p>Open it in the INKJETPRINT app. If you don't have an account yet, it takes a minute with your ABN.</p>
              <a className="btn primary" href={`inkjetprint://s/${code}`}>Open in the app</a>
            </>
          ) : (
            <>
              <h1 style={{ marginTop: 0, fontSize: 24 }}>This link has expired</h1>
              <p>Ask the person who sent it for a new one.</p>
            </>
          )}
          <div style={{ marginTop: 18 }}>
            <StoreButtons desktop={false} />
          </div>
        </div>
      </div>
    </Page>
  );
}
