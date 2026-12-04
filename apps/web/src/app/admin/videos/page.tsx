"use client";
/** Customer videos for the video reward, plus the product video library. Unbranded videos never go on YouTube. */
import { useState } from "react";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function VideosPage() {
  const list = useAdmin<any[]>("/videos");
  const [tab, setTab] = useState<"pending" | "all">("pending");
  const decide = useAdminAction(({ id, b }: { id: string; b: unknown }) => admin.post(`/approvals/video/${id}`, b));
  const patch = useAdminAction(({ id, b }: { id: string; b: unknown }) => admin.patch(`/videos/${id}`, b));
  const rows = list.data?.filter((v) => (tab === "pending" ? v.status === "pending" : true));
  return (
    <>
      <Head title="Videos" sub="Approve customer videos to release their reward. One reward per video." />
      <div className="tabs">
        <button className={tab === "pending" ? "on" : ""} onClick={() => setTab("pending")}>To review</button>
        <button className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>All videos</button>
      </div>
      <div className="warn" style={{ marginBottom: 12 }}>Unbranded agent videos never go on YouTube. Customer videos are staff-only unless the customer gave public permission.</div>
      <Problem error={list.error ?? decide.error ?? patch.error} />
      <Card>
        <Table
          rows={rows}
          empty="Nothing to review."
          cols={[
            { key: "t", label: "Video", render: (v) => <><b>{v.title}</b><div className="small muted">{v.code ?? ""} {label(v.source)} · {(v.productTags ?? []).join(", ")}</div></> },
            { key: "p", label: "Permission", render: (v) => label(v.permissionLevel) },
            { key: "a", label: "Audience", render: (v) => label(v.audience) },
            { key: "s", label: "Status", render: (v) => <Pill value={v.status} /> },
            { key: "d", label: "Added", render: (v) => date(v.createdAt) },
            {
              key: "x",
              label: "",
              render: (v) =>
                v.status === "pending" ? (
                  <div className="row">
                    <button className="btn primary sm" onClick={() => decide.mutate({ id: v.id, b: { decision: "approve", highQuality: false } })}>Approve</button>
                    <button className="btn sm" onClick={() => decide.mutate({ id: v.id, b: { decision: "approve", highQuality: true } })}>Approve — high quality</button>
                    <button className="btn sm" onClick={() => { const note = prompt("What should they change?"); if (note) decide.mutate({ id: v.id, b: { decision: "retake", note } }); }}>Retake</button>
                    <button className="btn sm danger" onClick={() => decide.mutate({ id: v.id, b: { decision: "reject" } })}>Reject</button>
                  </div>
                ) : (
                  <button className="btn sm" onClick={() => patch.mutate({ id: v.id, b: { pinnedHome: !v.pinnedHome } })}>{v.pinnedHome ? "Unpin" : "Pin to home"}</button>
                ),
            },
          ]}
        />
      </Card>
    </>
  );
}
