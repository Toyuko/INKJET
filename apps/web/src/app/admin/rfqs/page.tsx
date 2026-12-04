"use client";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { date, label } from "@/lib/format";
import { Card, Head, Pill, Problem, Table } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function RfqsPage() {
  const q = useAdmin<{ r: any; biz: string }[]>("/rfqs");
  const set = useAdminAction(({ id, status }: { id: string; status: string }) => admin.patch(`/rfqs/${id}`, { status }));
  const files = async (id: string) => {
    const list = await admin.get<{ key: string; url: string }[]>(`/rfqs/${id}/files`);
    list.forEach((f) => window.open(f.url, "_blank", "noopener"));
  };
  return (
    <>
      <Head title="Requests for quote" sub="Machines, line projects, custom work and POs without a quote." />
      <Problem error={q.error ?? set.error} />
      <Card>
        <Table
          rows={q.data}
          empty="No requests."
          cols={[
            { key: "b", label: "Business", render: (x) => <><b>{x.biz}</b>{x.r.isPoWithoutQuote && <div><span className="pill amber">PO without quote</span></div>}</> },
            { key: "c", label: "What", render: (x) => <><b>{label(x.r.category)}</b><div className="small">{x.r.description}</div>{Object.entries(x.r.fields ?? {}).map(([k, v]) => <div key={k} className="small muted">{k}: {String(v)}</div>)}</> },
            { key: "f", label: "Files", render: (x) => (x.r.fileKeys?.length ? <button className="btn sm" onClick={() => void files(x.r.id)}>{x.r.fileKeys.length} file(s)</button> : "—") },
            { key: "d", label: "Received", render: (x) => date(x.r.createdAt) },
            { key: "s", label: "Status", render: (x) => <Pill value={x.r.status} /> },
            {
              key: "x",
              label: "",
              render: (x) => (
                <select className="btn sm" value={x.r.status} onChange={(e) => set.mutate({ id: x.r.id, status: e.target.value })}>
                  {["new", "in_progress", "quoted", "closed"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </select>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
