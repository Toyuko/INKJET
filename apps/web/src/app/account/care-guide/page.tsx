"use client";
/** Care guide acknowledgement on the web account portal (plan 10.1). Same wording as the app. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CARE_GUIDE as G } from "@ijp/shared";
import { api } from "@/lib/api";
import { Card, Problem } from "@/components/ui";

export default function CareGuidePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  const ack = useMutation({
    mutationFn: () => api.me.ackCareGuide(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["me"] });
      router.push("/account");
    },
  });
  const acked = Boolean(me.data?.member?.careGuideAckAt);

  return (
    <div style={{ background: "var(--soft)", minHeight: "100vh" }}>
      <header className="topbar">
        <div className="in">
          <Link href="/account" className="logo">INKJET<span>PRINT</span></Link>
          <nav>
            <Link href="/account">Account</Link>
            <Link href="/account/support">Support</Link>
          </nav>
        </div>
      </header>
      <div className="wrap" style={{ padding: "28px 20px 60px", maxWidth: 820 }}>
        <p className="small muted" style={{ marginTop: 0 }}>
          <Link href="/account">← Account</Link>
        </p>
        <h1 style={{ marginTop: 0 }}>{G.title}</h1>
        <p className="muted">{G.revision} · {G.appliesTo}</p>
        <Problem error={ack.error} />

        <Card title="EARTH THE PRINTER">
          <p>{G.earth}</p>
        </Card>

        <Card title="The 4 golden rules">
          <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 12 }}>
            {G.goldenRules.map((r) => (
              <li key={r.title}>
                <b>{r.title}</b>
                <div>{r.body}</div>
              </li>
            ))}
          </ol>
        </Card>

        {(
          [
            ["Start of shift", G.shift.start],
            ["During production", G.shift.during],
            ["End of shift", G.shift.end],
          ] as const
        ).map(([title, items]) => (
          <Card key={title} title={title}>
            <ol style={{ margin: 0, paddingLeft: 20 }}>
              {items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </Card>
        ))}

        <Card title="Print test and nozzle settings">
          {G.printTest.map((t) => (
            <div key={t.title} style={{ marginBottom: 12 }}>
              <b>{t.title}</b>
              <p style={{ margin: "4px 0 0" }}>{t.body}</p>
            </div>
          ))}
        </Card>

        <Card title="Print fault guide">
          {G.faults.map((f) => (
            <div key={f.name} style={{ marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid var(--line)" }}>
              <div className="row between">
                <b>{f.name}</b>
                {!f.covered ? <span className="pill red">NOT COVERED</span> : null}
              </div>
              <p className="small muted" style={{ margin: "4px 0" }}>{f.see}</p>
              <p style={{ margin: 0 }}>{f.fix}</p>
            </div>
          ))}
        </Card>

        <Card title="Cleaning — ANSER wiper cloths only">
          <p className="err" style={{ fontWeight: 700 }}>NO ALCOHOL. EVER.</p>
          <p>{G.noAlcohol}</p>
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {G.cleaning.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </Card>

        <Card title="What voids the warranty">
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {G.voids.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
          <p className="small muted">{G.warrantyLine}</p>
        </Card>

        <Card title="Cartridge problems and returns">
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {G.returns.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <p className="small muted">{G.contactLine}</p>
        </Card>

        <div className="row" style={{ gap: 10, marginTop: 8 }}>
          <Link className="btn" href="/account/support/new">Report a problem</Link>
          <button className="btn primary" disabled={ack.isPending || !me.data?.member} onClick={() => ack.mutate()}>
            {acked ? "I've read it again" : "I've read it"}
          </button>
        </div>
        {!me.data?.member ? <p className="small muted">Sign in with an approved business membership to acknowledge the guide.</p> : null}
        {acked && me.data?.member?.careGuideAckAt ? (
          <p className="small muted">Last acknowledged {new Date(me.data.member.careGuideAckAt).toLocaleString("en-AU")}.</p>
        ) : null}
      </div>
    </div>
  );
}
