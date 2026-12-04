"use client";
/** Create a support ticket from the web account portal (plan 10.2). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CARE_GUIDE, CONTACT } from "@ijp/shared";
import { api, setBusinessId } from "@/lib/api";
import { Card, Field, Problem } from "@/components/ui";

async function uploadTicketPhoto(file: File): Promise<string> {
  const { key, url } = await api.uploads.presign("ticket", file.name, file.type || "image/jpeg");
  const put = await fetch(url, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/jpeg" } });
  if (!put.ok) throw new Error("Could not upload that photo. Try again.");
  return key;
}

export default function NewSupportTicketPage() {
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  useEffect(() => {
    if (me.data?.business) setBusinessId(me.data.business.id);
  }, [me.data]);
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: Boolean(me.data?.business?.approved) });

  const [equipmentId, setEquipmentId] = useState("");
  const [problemType, setProblemType] = useState<"cartridge" | "printer" | "machine" | "question" | "loan_printer" | "onsite_visit">("cartridge");
  const [urgency, setUrgency] = useState<"line_stopped" | "running_with_problem" | "question">("running_with_problem");
  const [description, setDescription] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [serialPhoto, setSerialPhoto] = useState<string | null>(null);
  const [testPhoto, setTestPhoto] = useState<string | null>(null);
  const [mediaKeys, setMediaKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const send = useMutation({
    mutationFn: () =>
      api.support.create({
        problemType,
        urgency,
        description: description.trim(),
        equipmentId: equipmentId || undefined,
        errorCode: errorCode.trim() || undefined,
        cartridgeSerialPhotoKey: serialPhoto ?? undefined,
        testPrintPhotoKey: testPhoto ?? undefined,
        mediaKeys,
      }),
    onSuccess: (r) => router.replace(`/account/support/${r.id}`),
  });

  async function onFile(file: File | undefined, setKey: (k: string) => void) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setKey(await uploadTicketPhoto(file));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (description.trim().length < 5) return setError(new Error("Describe what happened (at least a few words)."));
    if (problemType === "cartridge" && (!serialPhoto || !testPhoto)) {
      return setError(new Error("Cartridge claims need a serial-label photo and a Message 1 test-print photo."));
    }
    setError(null);
    send.mutate();
  }

  const ready = Boolean(me.data?.business?.approved);

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/account" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            <Link href="/account/support">Tickets</Link>
            <Link href="/account/care-guide">Care guide</Link>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px", maxWidth: 720 }}>
        <p className="small muted" style={{ marginTop: 0 }}>
          <Link href="/account/support">← Support</Link>
        </p>
        <h1 style={{ marginTop: 0 }}>Report a problem</h1>
        <p className="muted">Line stopped? Call {CONTACT.supportPhone} as well — we prioritise those tickets.</p>
        {!ready ? <div className="note">Your business needs to be approved before you can open a ticket.</div> : null}

        {problemType === "cartridge" ? (
          <div className="note" style={{ marginBottom: 12 }}>
            Before you send a cartridge claim, check the <Link href="/account/care-guide">Cartridge Care Guide</Link> — especially capping and ANSER wiper cloths only. {CARE_GUIDE.warrantyLine}
          </div>
        ) : null}

        <form onSubmit={submit}>
          <Card title="What's wrong">
            <Field label="Printer">
              <select className="btn" style={{ width: "100%", textAlign: "left" }} value={equipmentId} onChange={(e) => setEquipmentId(e.target.value)}>
                <option value="">Select if known</option>
                {(printers.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>{p.model} · {p.serial}</option>
                ))}
              </select>
            </Field>
            <Field label="Problem type">
              <select className="btn" style={{ width: "100%", textAlign: "left" }} value={problemType} onChange={(e) => setProblemType(e.target.value as typeof problemType)}>
                <option value="cartridge">Cartridge</option>
                <option value="printer">Printer</option>
                <option value="machine">Machine</option>
                <option value="question">Question</option>
                <option value="loan_printer">Loan printer</option>
                <option value="onsite_visit">On-site visit</option>
              </select>
            </Field>
            <Field label="Urgency">
              <select className="btn" style={{ width: "100%", textAlign: "left" }} value={urgency} onChange={(e) => setUrgency(e.target.value as typeof urgency)}>
                <option value="line_stopped">Line stopped</option>
                <option value="running_with_problem">Running with a problem</option>
                <option value="question">Question</option>
              </select>
            </Field>
            <Field label="Describe it" hint="What happened and when it started">
              <textarea className="btn" style={{ width: "100%", minHeight: 120, textAlign: "left", cursor: "text" }} value={description} onChange={(e) => setDescription(e.target.value)} required />
            </Field>
            <Field label="Error code or light (if any)">
              <input className="btn" style={{ width: "100%", textAlign: "left", cursor: "text" }} value={errorCode} onChange={(e) => setErrorCode(e.target.value)} placeholder="0x40B2 or Red — 6" />
            </Field>
          </Card>

          {problemType === "cartridge" ? (
            <Card title="Required for cartridges">
              <Field label="Photo of the serial label on the side of the cartridge">
                <input type="file" accept="image/*" disabled={busy} onChange={(e) => void onFile(e.target.files?.[0], setSerialPhoto)} />
                {serialPhoto ? <span className="small" style={{ color: "var(--green)" }}>Uploaded</span> : <span className="small muted">Required</span>}
              </Field>
              <Field label="Photo of the Message 1 test print">
                <input type="file" accept="image/*" disabled={busy} onChange={(e) => void onFile(e.target.files?.[0], setTestPhoto)} />
                {testPhoto ? <span className="small" style={{ color: "var(--green)" }}>Uploaded</span> : <span className="small muted">Required</span>}
              </Field>
              <p className="small muted">Don't post a cartridge back until we approve the return.</p>
            </Card>
          ) : null}

          <Card title="Extra photos (optional)">
            <input
              type="file"
              accept="image/*,video/*"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setBusy(true);
                setError(null);
                try {
                  const key = await uploadTicketPhoto(f);
                  setMediaKeys((m) => [...m, key]);
                } catch (err) {
                  setError(err);
                } finally {
                  setBusy(false);
                  e.target.value = "";
                }
              }}
            />
            <p className="small muted">{mediaKeys.length ? `${mediaKeys.length} file(s) attached` : "Add extra photos or a short video if it helps."}</p>
          </Card>

          <Problem error={error ?? send.error} />
          <button className="btn primary" disabled={!ready || busy || send.isPending} type="submit">
            Send to INKJETPRINT
          </button>
        </form>
      </div>
    </div>
  );
}
