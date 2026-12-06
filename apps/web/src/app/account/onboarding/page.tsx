"use client";
/** Web business onboarding: verified user adds ABN + business details. The business then waits for staff approval. */
import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CONTACT, isValidAbn, normalisePostcode } from "@ijp/shared";
import { ApiError, api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Pill, Problem } from "@/components/ui";

const STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"] as const;

type AbnResult = Awaited<ReturnType<typeof api.onboarding.abn>>;
type LookupState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "found"; data: AbnResult }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

function formatAbn(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 11);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 11)].filter(Boolean).join(" ");
}

function OnboardingForm() {
  const qc = useQueryClient();
  const params = useSearchParams();
  const { data, me } = useMe("/account/onboarding");

  const [type, setType] = useState<"customer" | "agent">(params.get("type") === "agent" ? "agent" : "customer");
  const [abn, setAbn] = useState("");
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [state, setState] = useState("");
  const [mobile, setMobile] = useState("");
  const [position, setPosition] = useState("");
  const [siteName, setSiteName] = useState("");
  const [sitePostcode, setSitePostcode] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") ?? "");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [lookup, setLookup] = useState<LookupState>({ kind: "idle" });
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => {
      const cleanAbn = abn.replace(/\s/g, "");
      const site = siteName.trim()
        ? { name: siteName.trim(), ...(normalisePostcode(sitePostcode) ? { postcode: normalisePostcode(sitePostcode)! } : {}) }
        : undefined;
      return api.onboarding.business({
        abn: cleanAbn,
        name: name.trim(),
        type,
        industry: industry.trim() || undefined,
        state: state || undefined,
        mobile: mobile.trim() || undefined,
        position: position.trim() || undefined,
        referralCode: referralCode.trim() || undefined,
        marketingOptIn,
        site,
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
  });

  async function checkAbn() {
    setLocalError(null);
    const clean = abn.replace(/\s/g, "");
    if (!isValidAbn(clean)) return setLookup({ kind: "error", message: "That ABN doesn't look valid. Check the 11 digits." });
    setLookup({ kind: "loading" });
    try {
      const r = await api.onboarding.abn(clean);
      setLookup({ kind: "found", data: r });
      if (!name.trim()) setName(r.businessNames[0] ?? r.entityName);
      if (!state && r.state && (STATES as readonly string[]).includes(r.state)) setState(r.state);
    } catch (e) {
      if (e instanceof ApiError && e.code === "abr_not_configured") {
        setLookup({ kind: "unavailable", message: "ABN lookup isn't available right now. You can still continue — we confirm your ABN when we approve your account." });
      } else {
        setLookup({ kind: "error", message: e instanceof Error ? e.message : "ABN lookup failed." });
      }
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (!isValidAbn(abn)) return setLocalError("Enter a valid 11-digit ABN.");
    if (name.trim().length < 2) return setLocalError("Enter your business name.");
    if (sitePostcode.trim() && !normalisePostcode(sitePostcode)) return setLocalError("Postcode must be 4 digits.");
    submit.mutate();
  }

  const business = data?.business;
  const emailVerified = data?.user?.emailVerified;

  if (me.isLoading) return <p className="muted">Loading…</p>;

  if (business || submit.isSuccess) {
    return (
      <>
        <PortalHead title="Business onboarding" back={{ href: "/account", label: "Dashboard" }} />
        <Card title={business?.name ?? "Business submitted"} right={<Pill value={business?.approved ? "approved" : "awaiting_approval"} />}>
          {business?.approved ? (
            <>
              <p style={{ marginTop: 0 }}>Your business is approved. You can now see your account price and request quotes.</p>
              <Link className="btn primary" href="/account">Go to dashboard</Link>
            </>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>
                <b>Thanks — we&apos;re checking your account.</b> We approve new businesses within one business day. Quotes and account prices stay locked until then, and you&apos;ll get a notification when it&apos;s approved.
              </p>
              <p className="small muted">Questions? Call {CONTACT.supportPhone}.</p>
              <Link className="btn" href="/account">Back to dashboard</Link>
            </>
          )}
        </Card>
      </>
    );
  }

  return (
    <>
      <PortalHead
        title="Add your business"
        back={{ href: "/account", label: "Dashboard" }}
        sub="Add your business with its ABN. We review every new business before it is approved."
      />

      {data?.user && !emailVerified ? (
        <div className="warn">
          <b>Verify your email first</b>
          <p style={{ margin: "6px 0 10px" }}>Business registration stays locked until your email is verified.</p>
          <Link className="btn primary" href="/verify-email">Email verification help</Link>
        </div>
      ) : (
        <form className="portal-form" onSubmit={onSubmit} style={{ display: "grid", gap: 16, maxWidth: 720 }}>
          <Card title="I am a…">
            <div style={{ display: "grid", gap: 8 }}>
              <label className="check">
                <input type="radio" name="type" checked={type === "customer"} onChange={() => setType("customer")} />
                <span><b>Customer</b> — I buy coding and marking equipment and consumables for my business.</span>
              </label>
              <label className="check">
                <input type="radio" name="type" checked={type === "agent"} onChange={() => setType("agent")} />
                <span><b>Agent</b> — I want to become an INKJETPRINT agent. After approval you complete the agent application.</span>
              </label>
            </div>
          </Card>

          <Card title="Business">
            <div style={{ display: "grid", gap: 12 }}>
              <Field label="ABN" hint="11 digits">
                <div className="row" style={{ gap: 8 }}>
                  <input
                    style={{ flex: 1 }}
                    inputMode="numeric"
                    value={abn}
                    onChange={(e) => {
                      setAbn(formatAbn(e.target.value));
                      setLookup({ kind: "idle" });
                    }}
                    placeholder="00 000 000 000"
                    required
                  />
                  <button type="button" className="btn" disabled={lookup.kind === "loading" || abn.replace(/\s/g, "").length < 11} onClick={() => void checkAbn()}>
                    {lookup.kind === "loading" ? "Checking…" : "Look up"}
                  </button>
                </div>
              </Field>
              {lookup.kind === "found" && (
                <div className="note">
                  <b>{lookup.data.entityName}</b>
                  {lookup.data.businessNames[0] && lookup.data.businessNames[0] !== lookup.data.entityName ? ` (trading as ${lookup.data.businessNames[0]})` : ""}
                  <div className="small" style={{ marginTop: 4 }}>
                    {lookup.data.active ? "ABN active" : "ABN not active"} · GST {lookup.data.gstRegistered ? "registered" : "not registered"}
                    {lookup.data.state ? ` · ${lookup.data.state}` : ""}
                  </div>
                </div>
              )}
              {lookup.kind === "unavailable" && <div className="note">{lookup.message}</div>}
              {lookup.kind === "error" && <div className="err">{lookup.message}</div>}

              <Field label="Business name">
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </Field>
              <div className="grid2">
                <Field label="State (optional)">
                  <select value={state} onChange={(e) => setState(e.target.value)}>
                    <option value="">—</option>
                    {STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
                <Field label="Industry (optional)">
                  <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Food and beverage" />
                </Field>
              </div>
            </div>
          </Card>

          <Card title="You">
            <div className="grid2">
              <Field label="Mobile (optional)">
                <input type="tel" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </Field>
              <Field label="Position (optional)">
                <input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="e.g. Production manager" />
              </Field>
            </div>
          </Card>

          <Card title="First site (optional)">
            <div className="grid2">
              <Field label="Site name">
                <input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="e.g. Main factory" />
              </Field>
              <Field label="Site postcode" hint="4 digits">
                <input inputMode="numeric" maxLength={4} value={sitePostcode} onChange={(e) => setSitePostcode(e.target.value.replace(/\D/g, ""))} />
              </Field>
            </div>
          </Card>

          <Card title="Optional">
            <div style={{ display: "grid", gap: 12 }}>
              <Field label="Referral code (optional)">
                <input value={referralCode} onChange={(e) => setReferralCode(e.target.value)} />
              </Field>
              <label className="check">
                <input type="checkbox" checked={marketingOptIn} onChange={(e) => setMarketingOptIn(e.target.checked)} />
                Email me INKJETPRINT news and special offers (optional).
              </label>
            </div>
          </Card>

          <Problem error={localError ? new Error(localError) : submit.error} />
          <div className="note">
            After you submit, your business is <b>awaiting approval</b>. We approve new businesses within one business day. Questions? Call {CONTACT.supportPhone}.
            See our interim <Link href="/terms">terms</Link> and <Link href="/privacy">privacy</Link> summaries.
          </div>
          <div>
            <button className="btn primary" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit for approval"}</button>
          </div>
        </form>
      )}
    </>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense>
      <OnboardingForm />
    </Suspense>
  );
}
