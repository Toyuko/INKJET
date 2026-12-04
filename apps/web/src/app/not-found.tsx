import Link from "next/link";
import { Page } from "@/components/site";

export default function NotFound() {
  return (
    <Page>
      <div className="narrow">
        <div className="card">
          <h1 style={{ marginTop: 0, fontSize: 24 }}>Page not found</h1>
          <p>The link may have expired or been typed wrong.</p>
          <Link className="btn primary" href="/">Home</Link>
        </div>
      </div>
    </Page>
  );
}
