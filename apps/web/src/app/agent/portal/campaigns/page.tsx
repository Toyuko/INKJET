"use client";
/** Postcode ad campaigns. Submitting only sends it for review; any reward is withheld until a qualifying paid machine sale. */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_CAMPAIGN_POSTCODES, normalisePostcode } from "@ijp/shared";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

export default function CampaignsPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [raw, setRaw] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const list = useQuery({ queryKey: ["agent-campaigns"], queryFn: () => api.agents.campaigns() });
  const create = useMutation({
    mutationFn: (postcodes: string[]) => api.agents.createAdCampaign({ title: title.trim(), postcodes }),
    onSuccess: () => {
      setTitle("");
      setRaw("");
      void qc.invalidateQueries({ queryKey: ["agent-campaigns"] });
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const codes = parts.map((p) => normalisePostcode(p));
    if (!parts.length) return setLocalError("Add at least one postcode.");
    if (codes.some((c) => !c)) return setLocalError("Every postcode must be 4 digits.");
    const unique = [...new Set(codes as string[])];
    if (unique.length > MAX_CAMPAIGN_POSTCODES) return setLocalError(`Maximum ${MAX_CAMPAIGN_POSTCODES} postcodes per campaign.`);
    create.mutate(unique);
  }

  return (
    <>
      <PortalHead title="Ad campaigns" back={{ href: "/agent/portal", label: "Dashboard" }} sub="Submit a postcode advertising campaign for INKJETPRINT to review. A postcode can only be used once per quarter." />
      <div style={{ display: "grid", gap: 16 }}>
        <Card title="Submit a campaign">
          <form className="portal-form" onSubmit={submit}>
            <Field label="Campaign title"><input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} /></Field>
            <Field label={`Postcodes (up to ${MAX_CAMPAIGN_POSTCODES})`} hint="Separate with spaces or commas. 4 digits each.">
              <textarea value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="3175 3174 3977" required />
            </Field>
            <Problem error={localError ? new Error(localError) : create.error} />
            <div><button className="btn primary" disabled={create.isPending}>{create.isPending ? "Submitting…" : "Submit for review"}</button></div>
          </form>
        </Card>
        <Card title="Your campaigns">
          <Table
            rows={list.data}
            empty="No campaigns submitted yet."
            cols={[
              { key: "t", label: "Campaign", render: (c) => <><b>{c.title}</b>{c.status === "rejected" && c.rejectReason && <div className="small muted">{c.rejectReason}</div>}</> },
              { key: "q", label: "Quarter", render: (c) => c.quarter },
              { key: "p", label: "Postcodes", render: (c) => <span className="mono small">{c.postcodes.join(" ")}</span> },
              { key: "s", label: "Status", render: (c) => <Pill value={c.status === "submitted" ? "pending" : c.status}>{c.status}</Pill> },
              { key: "d", label: "Submitted", render: (c) => date(c.createdAt) },
            ]}
          />
          <Problem error={list.error} />
        </Card>
        <div className="note">Any campaign reward is withheld until a qualifying paid machine sale. INKJETPRINT will contact you about the decision.</div>
      </div>
    </>
  );
}
