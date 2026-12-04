/** QR sticker on a printer. With the app installed the phone opens it directly; this page is the fallback. */
import type { Metadata } from "next";
import { Page, StoreButtons } from "@/components/site";

type Props = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: "Printer QR",
  description: "Link this ANSER printer to your INKJETPRINT account. Open the app to register, check status or get help.",
  robots: { index: false, follow: false },
};

export default async function PrinterQr({ params }: Props) {
  const { code } = await params;
  return (
    <Page>
      <div className="narrow">
        <div className="card">
          <h1 style={{ marginTop: 0, fontSize: 24 }}>ANSER printer</h1>
          <p>This sticker links the printer to your INKJETPRINT account. Scan it in the app to register it, see its status, open its Web Console, order ink or get help.</p>
          <div className="row" style={{ margin: "16px 0" }}>
            <a className="btn primary" href={`inkjetprint://q/${code}`}>Open in the app</a>
          </div>
          <StoreButtons desktop={false} />
          <p className="small muted" style={{ marginTop: 18 }}>Line stopped? Call 0402 028 140.</p>
        </div>
      </div>
    </Page>
  );
}
