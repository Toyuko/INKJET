"use client";
/** Enquiry pins: postcode only. Never a street, name, phone or email. Your pins are private to you. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_ACTIVE_PINS, normalisePostcode } from "@ijp/shared";
import { api } from "@/lib/api";
import { date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

export default function PinsPage() {
  const qc = useQueryClient();
  const pins = useQuery({ queryKey: ["agent-pins"], queryFn: () => api.agents.pins() });
  const [postcode, setPostcode] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: (pc: string) => api.agents.addPin(pc),
    onSuccess: () => {
      setPostcode("");
      void qc.invalidateQueries({ queryKey: ["agent-pins"] });
    },
  });
  const now = Date.now();
  const active = (pins.data ?? []).filter((p) => !p.removedAt && new Date(p.expiresAt).getTime() > now);

  function submit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const pc = normalisePostcode(postcode);
    if (!pc) return setLocalError("Enter a 4-digit postcode. Pins never store a street, name, phone or email.");
    add.mutate(pc);
  }

  return (
    <>
      <PortalHead title="Enquiry pins" back={{ href: "/agent/portal", label: "Dashboard" }} sub={`Mark postcodes where you have an active enquiry. You can hold up to ${MAX_ACTIVE_PINS} active pins and they expire automatically.`} />
      <div style={{ display: "grid", gap: 16 }}>
        <Card title="Add a pin" right={<span className="small muted">{active.length} of {MAX_ACTIVE_PINS} active</span>}>
          <form className="portal-form" onSubmit={submit}>
            <Field label="Postcode" hint="4 digits only.">
              <input inputMode="numeric" maxLength={4} value={postcode} onChange={(e) => setPostcode(e.target.value.replace(/\D/g, ""))} placeholder="e.g. 3175" required />
            </Field>
            <Problem error={localError ? new Error(localError) : add.error} />
            <div><button className="btn primary" disabled={add.isPending || active.length >= MAX_ACTIVE_PINS}>{add.isPending ? "Adding…" : "Add pin"}</button></div>
          </form>
        </Card>
        <Card title="Your pins">
          <Table
            rows={pins.data}
            empty="No pins yet."
            cols={[
              { key: "p", label: "Postcode", render: (p) => <b>{p.postcode}</b> },
              { key: "s", label: "Source", render: (p) => label(p.source) },
              { key: "e", label: "Expires", render: (p) => date(p.expiresAt) },
              {
                key: "st",
                label: "Status",
                render: (p) => (p.removedAt ? <Pill value="cancelled">Removed</Pill> : new Date(p.expiresAt).getTime() > now ? <Pill value="active" /> : <Pill value="expired" />),
              },
            ]}
          />
          <Problem error={pins.error} />
        </Card>
      </div>
    </>
  );
}
