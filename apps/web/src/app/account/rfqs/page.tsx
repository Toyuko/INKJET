"use client";
/** Customer RFQ list + create form (PO/RFQ uploads for Stage 1A). */
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { uploadFile } from "@/lib/upload";
import { date, label } from "@/lib/format";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem, Table } from "@/components/ui";

type Rfq = {
  id: string;
  category: string;
  description: string;
  status: string;
  createdAt: string;
  poWithoutQuote?: boolean;
};

export default function AccountRfqsPage() {
  const { ready } = useMe("/account/rfqs");
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["rfqs"], queryFn: () => api.rfqs.list() as Promise<Rfq[]>, enabled: ready });

  const [category, setCategory] = useState("general");
  const [description, setDescription] = useState("");
  const [poWithoutQuote, setPoWithoutQuote] = useState(false);
  const [fileKeys, setFileKeys] = useState<string[]>([]);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const create = useMutation({
    mutationFn: () =>
      api.rfqs.create({
        category,
        description: description.trim(),
        fileKeys: fileKeys.length ? fileKeys : undefined,
        poWithoutQuote: poWithoutQuote || undefined,
      }),
    onSuccess: () => {
      setDescription("");
      setFileKeys([]);
      setFileNames([]);
      setPoWithoutQuote(false);
      void qc.invalidateQueries({ queryKey: ["rfqs"] });
    },
  });

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const keys: string[] = [];
      const names: string[] = [];
      for (const file of Array.from(files)) {
        keys.push(await uploadFile("rfq", file));
        names.push(file.name);
      }
      setFileKeys((k) => [...k, ...keys]);
      setFileNames((n) => [...n, ...names]);
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!description.trim()) return;
    create.mutate();
  }

  return (
    <>
      <PortalHead title="RFQs and POs" sub="Send a request for quote or attach a purchase order for staff review. Xero drafts are created by the API when configured." />
      <Problem error={list.error ?? create.error} />

      <Card title="New RFQ / PO">
        <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 560 }}>
          <Field label="Category">
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="general">General</option>
              <option value="printer">Printer</option>
              <option value="consumable">Ink / cartridges</option>
              <option value="spare">Spare parts</option>
              <option value="machine">End-of-line / machine</option>
              <option value="service">Service</option>
            </select>
          </Field>
          <Field label="Description">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} required placeholder="What do you need? Include model, quantity and site if known." />
          </Field>
          <Field label="Attachments (optional)">
            <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={(e) => void onFiles(e.target.files)} disabled={uploading || create.isPending} />
            {fileNames.length > 0 && <p className="small muted" style={{ margin: "6px 0 0" }}>Attached: {fileNames.join(", ")}</p>}
          </Field>
          <label className="check">
            <input type="checkbox" checked={poWithoutQuote} onChange={(e) => setPoWithoutQuote(e.target.checked)} />
            This is a purchase order without a prior quote
          </label>
          <button className="btn primary" type="submit" disabled={create.isPending || uploading || !description.trim()}>
            {create.isPending ? "Sending…" : "Submit RFQ"}
          </button>
          {create.isSuccess && <p className="small">Submitted. Staff will review — you will see status updates here.</p>}
        </form>
      </Card>

      <Card title="Your RFQs">
        <Table
          rows={list.data}
          empty="No RFQs yet."
          cols={[
            { key: "c", label: "Category", render: (x) => label(x.category) },
            { key: "d", label: "Description", render: (x) => <span className="small">{x.description.slice(0, 120)}{x.description.length > 120 ? "…" : ""}</span> },
            { key: "s", label: "Status", render: (x) => <Pill value={x.status}>{label(x.status)}</Pill> },
            { key: "a", label: "Submitted", render: (x) => date(x.createdAt) },
          ]}
        />
      </Card>
    </>
  );
}
