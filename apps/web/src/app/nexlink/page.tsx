"use client";
/**
 * The desktop app shows a QR to this page for the Android tablet. The real device check (Android version and CPU)
 * runs inside the INKJETPRINT app and again on the server — a browser can't read the CPU type reliably.
 */
import { useEffect, useState } from "react";
import { NEXLINK } from "@ijp/shared";

export default function NexLinkPage() {
  const [ua, setUa] = useState<{ android: number | null; ios: boolean } | null>(null);
  useEffect(() => {
    const s = navigator.userAgent;
    const m = s.match(/Android (\d+)/);
    setUa({ android: m ? Number(m[1]) : null, ios: /iPhone|iPad|iPod/.test(s) || (s.includes("Macintosh") && "ontouchend" in document) });
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "var(--soft)", padding: "40px 20px" }}>
      <div className="card" style={{ maxWidth: 520, margin: "0 auto" }}>
        <div className="logo" style={{ color: "var(--black)" }}>INKJET<span>PRINT</span></div>
        <h1 style={{ fontSize: 22 }}>ANSER NexLink for this tablet</h1>
        {ua?.ios ? (
          <div className="warn">NexLink is Android only. On iPhone and iPad, use the Printer Console in the INKJETPRINT app.</div>
        ) : ua?.android != null && ua.android < 11 ? (
          <div className="warn">This tablet runs Android {ua.android}. NexLink needs Android 11 or later — call 0402 028 140 and we'll help you choose a tablet.</div>
        ) : (
          <>
            <p>Open the INKJETPRINT app on this tablet. It checks the tablet and gives you the right file:</p>
            <ul>
              <li><b>NexLink {NEXLINK.v2.version}</b> — 64-bit, Android 13 or later. Recommended.</li>
              <li><b>NexLink {NEXLINK.v1.version}</b> — 32-bit, for older tablets only.</li>
            </ul>
            <div className="row">
              <a className="btn primary" href="inkjetprint://software/nexlink">Open in the app</a>
              <a className="btn" href="https://play.google.com/store/apps/details?id=au.com.inkjetprint.app">Get the app</a>
            </div>
          </>
        )}
        <p className="small muted" style={{ marginTop: 16 }}>Registered owners only. The file is never shared as a public link.</p>
      </div>
    </div>
  );
}
