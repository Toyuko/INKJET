"use client";
/** Sites (delivery locations) and the production lines at each. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Problem } from "@/components/ui";

function AddLine({ siteId }: { siteId: string }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: () => api.business.addLine(siteId, name.trim()),
    onSuccess: () => {
      setName("");
      void qc.invalidateQueries({ queryKey: ["sites"] });
    },
  });
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) add.mutate();
      }}
    >
      <input
        aria-label="New line name"
        placeholder="Add a line, e.g. Line 3 – cartons"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "6px 10px", minWidth: 220 }}
      />
      <button className="btn sm" disabled={add.isPending || !name.trim()}>{add.isPending ? "Adding…" : "Add line"}</button>
      <Problem error={add.error} />
    </form>
  );
}

export default function SitesPage() {
  const qc = useQueryClient();
  const { ready, allow } = useMe("/account/sites");
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites(), enabled: ready });
  const canManage = allow("manage_users");

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [postcode, setPostcode] = useState("");
  const [state, setState] = useState("");
  const add = useMutation({
    mutationFn: () => api.business.addSite({ name: name.trim(), address: address.trim() || undefined, postcode: postcode.trim() || undefined, state: state || undefined }),
    onSuccess: () => {
      setName("");
      setAddress("");
      setPostcode("");
      setState("");
      void qc.invalidateQueries({ queryKey: ["sites"] });
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate();
  }

  return (
    <>
      <PortalHead title="Sites and lines" back={{ href: "/account", label: "Account" }} sub="Where your printers run. Lines let support and Console tell your production lines apart." />
      {!ready ? (
        <div className="note">Sites are available once your business account is approved.</div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {sites.isLoading && <p className="muted">Loading…</p>}
          <Problem error={sites.error} />
          {sites.data?.length === 0 && <div className="note">No sites yet. {canManage ? "Add your first site below." : "Ask your account owner to add one."}</div>}
          {sites.data?.map((s) => (
            <Card key={s.id} title={s.name} right={s.postcode ? <span className="small muted">Postcode {s.postcode}</span> : undefined}>
              {s.lines.length === 0 ? (
                <p className="muted" style={{ marginTop: 0 }}>No lines yet.</p>
              ) : (
                <ul style={{ margin: "0 0 12px", paddingLeft: 18 }}>
                  {s.lines.map((l) => <li key={l.id}>{l.name}</li>)}
                </ul>
              )}
              <AddLine siteId={s.id} />
            </Card>
          ))}

          {canManage && (
            <Card title="Add a site">
              <form className="portal-form" onSubmit={submit}>
                <Field label="Site name">
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dandenong factory" required />
                </Field>
                <Field label="Street address (optional)">
                  <input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
                </Field>
                <div className="grid2">
                  <Field label="Postcode">
                    <input inputMode="numeric" maxLength={4} value={postcode} onChange={(e) => setPostcode(e.target.value)} />
                  </Field>
                  <Field label="State">
                    <select value={state} onChange={(e) => setState(e.target.value)}>
                      <option value="">—</option>
                      {["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </Field>
                </div>
                <Problem error={add.error} />
                <div><button className="btn primary" disabled={add.isPending || !name.trim()}>{add.isPending ? "Adding…" : "Add site"}</button></div>
              </form>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
