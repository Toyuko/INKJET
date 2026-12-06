"use client";
/** Registered printers with warranty and Console link. Registration needs serial and label photos, so it continues in the app. */
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Pill, Problem, Table } from "@/components/ui";

export default function PrintersPage() {
  const { ready, allow } = useMe("/account/printers");
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: ready });
  const canRegister = allow("register_printer");

  return (
    <>
      <PortalHead title="Printers" back={{ href: "/account", label: "Account" }} sub="Your registered printers, warranty dates and Console link.">
        {ready && canRegister && <a className="btn primary" href="inkjetprint://printers/register">Register a printer in the app</a>}
      </PortalHead>
      {!ready ? (
        <div className="note">Printers are available once your business account is approved.</div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          <Card>
            <Table
              rows={printers.data}
              empty="No printers registered yet. Registering needs the serial number, a photo of the serial label and the install date — start it in the INKJETPRINT app."
              cols={[
                { key: "m", label: "Model", render: (p) => <><b>{p.model}</b><div className="small muted mono">{p.serial}</div></> },
                { key: "site", label: "Site / line", render: (p) => [p.site, p.line].filter(Boolean).join(" / ") || "—" },
                { key: "w", label: "Warranty ends", render: (p) => (p.warrantyEndsOn ? date(p.warrantyEndsOn) : "—") },
                { key: "c", label: "Console", render: (p) => (p.consoleStatus ? <Pill value={p.consoleStatus}>{label(p.consoleStatus)}</Pill> : <span className="muted">Not linked</span>) },
                { key: "fw", label: "Firmware", render: (p) => (p.firmwareUpdate ? label(p.firmwareUpdate) : "—") },
                { key: "s", label: "", render: (p) => <Link className="btn sm" href="/account/support/new">Report a problem</Link> },
              ]}
            />
            <Problem error={printers.error} />
          </Card>
          <div className="note">
            Warranty dates are set when a printer registration is approved. Adding a printer to Printer Console (to watch its status) is done in the app or the desktop app.
          </div>
        </div>
      )}
    </>
  );
}
