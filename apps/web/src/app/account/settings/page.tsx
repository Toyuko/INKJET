"use client";
/** Profile, mailing list, two-factor sign-in and account deletion. */
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MAILING_CONSENT } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { PortalHead } from "@/components/PortalShell";
import { Card, Field, Problem } from "@/components/ui";

function authError(r: { error?: { message?: string } | null }, fallback: string) {
  if (r.error) throw new Error(r.error.message || fallback);
}

function Profile() {
  const qc = useQueryClient();
  const { data } = useMe();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (data?.user) {
      setName((n) => n || data.user.name);
      setMobile((m) => m || data.user.mobile || "");
    }
  }, [data?.user]);
  const save = useMutation({
    mutationFn: () => api.me.update({ name: name.trim() || undefined, mobile: mobile.trim() || undefined }),
    onSuccess: () => {
      setSaved(true);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    save.mutate();
  }
  return (
    <Card title="Profile">
      <form className="portal-form" onSubmit={submit}>
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
        </Field>
        <Field label="Email" hint="Your sign-in email. Contact support to change it.">
          <input value={data?.user.email ?? ""} readOnly disabled />
        </Field>
        <Field label="Mobile" hint={data?.member ? undefined : "Mobile is saved once your business membership exists."}>
          <input type="tel" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} />
        </Field>
        <Problem error={save.error} />
        {saved && !save.isPending && !save.error && <div className="note">Saved.</div>}
        <div><button className="btn primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save profile"}</button></div>
      </form>
    </Card>
  );
}

function Mailing() {
  const qc = useQueryClient();
  const { data } = useMe();
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get(), enabled: Boolean(data?.user) });
  const set = useMutation({
    mutationFn: (subscribed: boolean) => api.mailingList.set(subscribed, "website"),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["mailing-list"] }),
  });
  return (
    <Card title="Offers and updates">
      <label className="check">
        <input type="checkbox" checked={mail.data?.subscribed ?? false} disabled={set.isPending || mail.isLoading} onChange={(e) => set.mutate(e.target.checked)} />
        {mail.data?.consentText ?? MAILING_CONSENT}
      </label>
      <p className="small muted" style={{ marginBottom: 0 }}>
        {mail.data?.pending
          ? "Check your email and tap the confirm link before we send offers. Order and support emails always come through."
          : "Order, quote and support emails always come through, whatever you choose here."}
      </p>
      <Problem error={set.error ?? mail.error} />
    </Card>
  );
}

function TwoFactor() {
  const qc = useQueryClient();
  const { data } = useMe();
  const enabled = Boolean(data?.staff.twoFactorEnabled);
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ uri: string; secret: string; qr: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: async () => {
      const r = await authClient.twoFactor.enable({ password });
      authError(r, "Couldn't start two-factor setup. Check your password.");
      const d = r.data as { totpURI: string; backupCodes: string[] };
      const QR = (await import("qrcode")).default;
      const qr = await QR.toDataURL(d.totpURI, { margin: 1, width: 200 });
      const secret = new URL(d.totpURI).searchParams.get("secret") ?? "";
      setSetup({ uri: d.totpURI, secret, qr, backupCodes: d.backupCodes ?? [] });
      setPassword("");
      setDone(null);
    },
  });
  const verify = useMutation({
    mutationFn: async () => {
      const r = await authClient.twoFactor.verifyTotp({ code: code.trim() });
      authError(r, "That code didn't work. Check the 6 digits and try again.");
    },
    onSuccess: () => {
      setSetup(null);
      setCode("");
      setDone("Two-factor sign-in is on. You'll be asked for a code from your authenticator app each time you sign in.");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const disable = useMutation({
    mutationFn: async () => {
      const r = await authClient.twoFactor.disable({ password });
      authError(r, "Couldn't turn off two-factor. Check your password.");
    },
    onSuccess: () => {
      setPassword("");
      setDone("Two-factor sign-in is off.");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  return (
    <Card title="Two-factor sign-in" right={<span className={`pill ${enabled ? "green" : ""}`}>{enabled ? "On" : "Off"}</span>}>
      <p className="muted" style={{ marginTop: 0 }}>
        Add a 6-digit code from an authenticator app when you sign in. Recommended for owners and anyone who can see prices or pay for orders.
      </p>
      {done && <div className="note" style={{ marginBottom: 12 }}>{done}</div>}
      {setup ? (
        <div className="portal-form">
          <p style={{ margin: 0 }}><b>1.</b> Scan this with your authenticator app (or enter the key by hand).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="Two-factor setup QR code" width={200} height={200} style={{ border: "1px solid var(--line)", borderRadius: 8 }} />
          {setup.secret && <div className="portal-code mono">{setup.secret}</div>}
          {setup.backupCodes.length > 0 && (
            <div className="warn">
              <b>Save your backup codes now.</b> Each works once if you lose your phone. We can&apos;t show them again.
              <div className="portal-code mono" style={{ marginTop: 8 }}>{setup.backupCodes.join("\n")}</div>
            </div>
          )}
          <Field label="2. Enter the 6-digit code to finish">
            <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" />
          </Field>
          <Problem error={verify.error} />
          <div className="row">
            <button className="btn primary" disabled={verify.isPending || code.trim().length < 6} onClick={() => verify.mutate()}>{verify.isPending ? "Checking…" : "Turn on"}</button>
            <button className="btn" onClick={() => setSetup(null)}>Cancel</button>
          </div>
        </div>
      ) : (
        <form
          className="portal-form"
          onSubmit={(e) => {
            e.preventDefault();
            (enabled ? disable : start).mutate();
          }}
        >
          <Field label="Confirm your password">
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <Problem error={start.error ?? disable.error} />
          <div>
            <button className={`btn ${enabled ? "danger" : "primary"}`} disabled={start.isPending || disable.isPending || !password}>
              {enabled ? (disable.isPending ? "Turning off…" : "Turn off two-factor") : start.isPending ? "Starting…" : "Set up two-factor"}
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const { data, isOwner } = useMe();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const del = useMutation({
    mutationFn: () => api.me.deleteAccount(),
    onSuccess: async () => {
      await authClient.signOut().catch(() => undefined);
      router.replace("/");
    },
  });
  const phrase = "DELETE";
  return (
    <Card title="Delete account">
      <p className="muted" style={{ marginTop: 0 }}>
        Permanently deletes your sign-in and your membership. This can&apos;t be undone.
        {isOwner && " If you are the only member of your business, the business is also suspended."} Orders and invoices already issued are kept for our records.
      </p>
      {!open ? (
        <button className="btn danger" onClick={() => setOpen(true)}>Delete my account…</button>
      ) : (
        <div className="portal-form">
          <Field label={`Type ${phrase} to confirm`} hint={data?.user.email}>
            <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          </Field>
          <Problem error={del.error} />
          <div className="row">
            <button className="btn danger" disabled={text !== phrase || del.isPending} onClick={() => del.mutate()}>{del.isPending ? "Deleting…" : "Delete permanently"}</button>
            <button className="btn" onClick={() => { setOpen(false); setText(""); }}>Keep my account</button>
          </div>
        </div>
      )}
    </Card>
  );
}

export default function SettingsPage() {
  useMe("/account/settings");
  return (
    <div style={{ maxWidth: 720 }}>
      <PortalHead title="Settings" back={{ href: "/account", label: "Account" }} sub="Your profile, email preferences and sign-in security." />
      <div style={{ display: "grid", gap: 16 }}>
        <Profile />
        <Mailing />
        <TwoFactor />
        <DeleteAccount />
      </div>
    </div>
  );
}
