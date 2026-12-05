/** Register a business after email verification (sign-up defers this until verified). */
import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { formatAbn, isValidAbn, isValidAuPostcode, normaliseAuMobile } from "@ijp/shared";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

type AbnInfo = { name: string; gst: boolean; state: string | null; active: boolean };

export default function AddBusiness() {
  const params = useLocalSearchParams<{ ref?: string }>();
  const [abn, setAbn] = useState("");
  const [biz, setBiz] = useState<AbnInfo | null>(null);
  const [abnBusy, setAbnBusy] = useState(false);
  const [abnHint, setAbnHint] = useState<string | undefined>();
  const [type, setType] = useState<"customer" | "agent">("customer");
  const [mobile, setMobile] = useState("");
  const [position, setPosition] = useState("");
  const [postcode, setPostcode] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [nameFallback, setNameFallback] = useState("");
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
      const digits = abn.replace(/\D/g, "");
      if (!isValidAbn(digits)) throw new Error("Enter a valid 11-digit ABN.");
      if (postcode && !isValidAuPostcode(postcode)) throw new Error("Postcode must be 4 digits.");
      if (mobile && !normaliseAuMobile(mobile)) throw new Error("Use an Australian mobile starting with 04.");
      await api.onboarding.business({
        abn: digits,
        name: biz?.name ?? nameFallback.trim(),
        type,
        mobile: mobile.trim() || undefined,
        position: position.trim() || undefined,
        state: biz?.state ?? undefined,
        referralCode: params.ref ? String(params.ref) : undefined,
        marketingOptIn: marketing,
        site: postcode ? { name: "Main site", postcode: postcode.trim(), state: biz?.state ?? undefined } : undefined,
      });
      await queryClient.invalidateQueries();
      Alert.alert("Submitted", "We'll approve your business shortly.");
      router.replace(type === "agent" ? "/agent/apply" : "/(tabs)/account");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const abnDigits = abn.replace(/\D/g, "");
  const canSubmit = isValidAbn(abnDigits) && !abnBusy && Boolean(biz?.name || nameFallback.trim());

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Add your business</Text>
      <P muted small>Your email is verified. Enter the ABN so we can approve your account.</P>
      <Section title="Business">
        <Choice value={type} onChange={setType} options={[{ value: "customer", label: "I use ANSER printers or IJP-MTI machines" }, { value: "agent", label: "I want to become an agent" }]} />
        <Field label="ABN" value={abn} onChangeText={checkAbn} keyboardType="number-pad" hint={abnBusy ? "Looking up ABN…" : abnHint} />
        {biz ? (
          <Card accent={biz.active ? C.green : C.amber}>
            <Text style={{ fontWeight: "700" }}>{biz.name}</Text>
            <P muted small>
              ABN {formatAbn(abnDigits)} · {biz.gst ? "GST registered" : "Not registered for GST"}
              {biz.state ? ` · ${biz.state}` : ""}
            </P>
          </Card>
        ) : (
          <Field label="Business name (if lookup failed)" value={nameFallback} onChangeText={setNameFallback} />
        )}
        <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
        <Field label="Your position (optional)" value={position} onChangeText={setPosition} />
        <Field label="Site postcode" value={postcode} onChangeText={(v) => setPostcode(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
        <Choice value={marketing ? "y" : null} onChange={() => setMarketing(!marketing)} options={[{ value: "y", label: "Send me app-only deals (optional)" }]} />
      </Section>
      <ErrorNote error={error} />
      <Button title="Submit for approval" onPress={submit} loading={busy} disabled={!canSubmit} />
    </Screen>
  );
}