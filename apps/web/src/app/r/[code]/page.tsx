/** Referral and event links. The code is kept so onboarding can credit the referrer (and the agent, if any). */
import Link from "next/link";
import { Page, StoreButtons } from "@/components/site";
import { publicGet } from "@/lib/server";

type Props = { params: Promise<{ code: string }> };

export default async function Referral({ params }: Props) {
  const { code } = await params;
  const r = await publicGet<{ referredBy: string; kind: string; event: string | null; code?: string }>(`/v1/r/${encodeURIComponent(code)}`, 0);
  const displayCode = (r?.code ?? code).toUpperCase();
  const isAgent = r?.kind === "agent";
  return (
    <Page>
      <div className="narrow">
        <div className="card">
          {r ? (
            <>
              <h1 style={{ marginTop: 0, fontSize: 24 }}>
                {r.event
                  ? `Welcome from ${r.event}`
                  : isAgent
                    ? `${r.referredBy} introduced you to INKJETPRINT`
                    : `${r.referredBy} invited you to INKJETPRINT`}
              </h1>
              <p>
                {isAgent
                  ? "Get the app, create your account with your ABN, and enter this agent referral code when asked so we can credit your agent:"
                  : "Get the app, create your account with your ABN, and enter this code when asked:"}
              </p>
              <p className="mono" style={{ fontSize: 22, letterSpacing: "0.1em" }}>{displayCode}</p>
              <p className="small muted">
                {isAgent
                  ? "Your agent may receive commission on paid printer and machine sales — never on ink or cartridges."
                  : "Credit applies once your first order is paid. It's never used on ink or cartridges."}
              </p>
            </>
          ) : (
            <>
              <h1 style={{ marginTop: 0, fontSize: 24 }}>This link isn't active</h1>
              <p>You can still create an account in the app.</p>
            </>
          )}
          <div style={{ margin: "18px 0" }}>
            <StoreButtons desktop={false} />
          </div>
          <div className="row">
            <a className="btn primary" href={`inkjetprint://r/${displayCode}`}>Open in the app</a>
            <Link className="btn" href={`/sign-in?ref=${encodeURIComponent(displayCode)}`}>Use the website</Link>
          </div>
        </div>
      </div>
    </Page>
  );
}
