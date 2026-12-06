/**
 * Sign up with an ABN (ABN Lookup fills the business name).
 * Email must be verified before POST /v1/onboarding/business — we stash the payload and finish on the verify screen.
 */
import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { formatAbn, isValidAbn, isValidAuPostcode, normaliseAuMobile } from "@ijp/shared";
import { api, authClient, queryClient } from "@/lib/api";
import { savePendingOnboarding } from "@/lib/pending-onboarding";
import { C } from "@/lib/theme";
import { Banner, Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

type AbnInfo = { name: string; gst: boolean; state: string | null; active: boolean };

export default function SignUp() {
  const params = useLocalSearchParams<{ ref?: string; invite?: string }>();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [abn, setAbn] = useState("");
  const [biz, setBiz] = useState<AbnInfo | null>(null);
  const [abnBusy, setAbnBusy] = useState(false);
  const [abnHint, setAbnHint] = useState<string | undefined>();
  const [type, setType] = useState<"customer" | "agent">("customer");
  const [mobile, setMobile] = useState("");
  const [position, setPosition] = useState("");
  const [postcode, setPostcode] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function checkAbn(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 11);
    const display = digits.length === 11 ? formatAbn(digits) : digits;
    setAbn(display);
    setBiz(null);
    setAbnHint(undefined);
    if (digits.length < 11) {
      if (digits.length > 0) setAbnHint("ABN needs 11 digits.");
      return;
    }
    if (!isValidAbn(digits)) {
      setAbnHint("That ABN isn't valid yet.");
      return;
    }
    setAbnBusy(true);
    try {
      const r = await api.onboarding.abn(digits);
      setBiz({
        name: r.businessNames[0] ?? r.entityName,
        gst: r.gstRegistered,
        state: r.state,
        active: r.active,
      });
      setAbnHint(r.active ? undefined : "This ABN isn't active on the ABR. We'll still take your request, but staff will check it.");
    } catch {
      setAbnHint("Couldn't look up that ABN right now. You can still continue — staff will check it.");
    } finally {
      setAbnBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (!params.invite) {
        const digits = abn.replace(/\D/g, "");
        if (!isValidAbn(digits)) throw new Error("Enter a valid 11-digit ABN.");
        if (postcode && !isValidAuPostcode(postcode)) throw new Error("Postcode must be 4 digits.");
        if (mobile && !normaliseAuMobile(mobile)) throw new Error("Use an Australian mobile starting with 04.");
      }
      const trimmedEmail = email.trim().toLowerCase();
      const r = await authClient.signUp.email({
        name: name.trim(),
        email: trimmedEmail,
        password,
        callbackURL: "inkjetprint://verify-email",
      });
      if (r.error) throw new Error(r.error.message ?? "Couldn't create your login");

      if (params.invite) {
        await savePendingOnboarding({ kind: "invite", token: String(params.invite) });
      } else {
        const digits = abn.replace(/\D/g, "");
        await savePendingOnboarding({
          kind: "business",
          payload: {
            abn: digits,
            name: biz?.name ?? name.trim(),
            type,
            mobile: mobile.trim() || undefined,
            position: position.trim() || undefined,
            state: biz?.state ?? undefined,
            referralCode: params.ref ? String(params.ref) : undefined,
            marketingOptIn: marketing,
            site: postcode ? { name: "Main site", postcode: postcode.trim(), state: biz?.state ?? undefined } : undefined,
          },
        });
      }
      await queryClient.invalidateQueries();
      Alert.alert("Check your email", "Confirm your email, then we'll finish registering your business.");
      router.replace({ pathname: "/(auth)/verify-email", params: { email: trimmedEmail } });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const abnDigits = abn.replace(/\D/g, "");
  const canSubmit =
    Boolean(name.trim()) &&
    Boolean(email.trim()) &&
    password.length >= 10 &&
    (Boolean(params.invite) || (isValidAbn(abnDigits) && !abnBusy));

  return (
    <Screen keyboard>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>{params.invite ? "Join your team" : "Request access"}</Text>
      {params.ref ? <Card accent={C.green}><P small>Referral code {String(params.ref).toUpperCase()} will be applied when you create your business.</P></Card> : null}
      {!params.invite ? (
        <Banner
          tone="info"
          title="After you create your account"
          body="Verify your email, then your business awaits INKJETPRINT approval before customer pricing unlocks. ABN Lookup needs the ABR credential on staging — you can still continue with a manually entered business name if lookup is unavailable."
        />
      ) : null}
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="Work email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 10 characters." />
      {!params.invite ? (
        <>
          <Section title="Your business">
            <Choice value={type} onChange={setType} options={[{ value: "customer", label: "I use ANSER printers or IJP-MTI machines" }, { value: "agent", label: "I want to become an agent" }]} />
            <Field
              label="ABN"
              value={abn}
              onChangeText={checkAbn}
              keyboardType="number-pad"
              hint={abnBusy ? "Looking up ABN…" : abnHint ?? (abnDigits.length > 0 && abnDigits.length < 11 ? "ABN needs 11 digits." : undefined)}
            />
            {biz ? (
              <Card accent={biz.active ? C.green : C.amber}>
                <Text style={{ fontWeight: "700" }}>{biz.name}</Text>
                <P muted small>
                  ABN {formatAbn(abnDigits)} · {biz.gst ? "GST registered" : "Not registered for GST"}
                  {biz.state ? ` · ${biz.state}` : ""}
                  {!biz.active ? " · inactive on ABR" : ""}
                </P>
              </Card>
            ) : null}
            <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" hint="Australian mobile, e.g. 04xx xxx xxx." />
            <Field label="Your position (optional)" value={position} onChangeText={setPosition} placeholder="Purchasing, production, owner…" />
            <Field label="Site postcode" value={postcode} onChangeText={(v) => setPostcode(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" hint={postcode && !isValidAuPostcode(postcode) ? "4-digit Australian postcode." : undefined} />
          </Section>
          <Choice value={marketing ? "y" : null} onChange={() => setMarketing(!marketing)} options={[{ value: "y", label: "Send me app-only deals (optional)" }]} />
        </>
      ) : null}
      <ErrorNote error={error} />
      <Button title="Create account" onPress={submit} loading={busy} disabled={!canSubmit} />
      <P muted small>Service messages (quotes, orders, support) are always on. Marketing is your choice and you can change it any time.</P>
    </Screen>
  );
}
