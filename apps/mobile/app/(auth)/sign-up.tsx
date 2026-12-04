/**
 * Sign up with an ABN (ABN Lookup fills the business name). New businesses wait for approval but can request
 * quotes, trials and sample prints straight away. Staff joining an existing business use their invite link.
 */
import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { formatAbn, isValidAbn } from "@ijp/shared";
import { api, authClient, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

export default function SignUp() {
  const params = useLocalSearchParams<{ ref?: string; invite?: string }>();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [abn, setAbn] = useState("");
  const [biz, setBiz] = useState<{ name: string; gst: boolean } | null>(null);
  const [type, setType] = useState<"customer" | "agent">("customer");
  const [mobile, setMobile] = useState("");
  const [postcode, setPostcode] = useState("");
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function checkAbn(v: string) {
    setAbn(v);
    setBiz(null);
    if (isValidAbn(v)) {
      try {
        const r = await api.onboarding.abn(v);
        setBiz({ name: r.businessNames[0] ?? r.entityName, gst: r.gstRegistered });
      } catch {
        /* ABN service down — staff will check */
      }
    }
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await authClient.signUp.email({ name, email: email.trim().toLowerCase(), password });
      if (r.error) throw new Error(r.error.message ?? "Couldn't create your login");
      if (params.invite) await api.onboarding.join(params.invite);
      else await api.onboarding.business({ abn, name: biz?.name ?? name, type, mobile, referralCode: params.ref, marketingOptIn: marketing, site: postcode ? { name: "Main site", postcode } : undefined });
      await queryClient.invalidateQueries();
      if (type === "agent" && !params.invite) {
        Alert.alert("Check your email", "Confirm your email, then finish the agent application and agreement in the app.");
        router.replace("/agent/apply");
      } else {
        Alert.alert("Check your email", "Confirm your email to finish. We'll approve your account shortly — you can request quotes, trials and sample prints now.");
        router.replace("/(tabs)");
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>{params.invite ? "Join your team" : "Request access"}</Text>
      <Field label="Your name" value={name} onChangeText={setName} />
      <Field label="Work email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 10 characters." />
      {!params.invite ? (
        <>
          <Section title="Your business">
            <Choice value={type} onChange={setType} options={[{ value: "customer", label: "I use ANSER printers or IJP-MTI machines" }, { value: "agent", label: "I want to become an agent" }]} />
            <Field label="ABN" value={abn} onChangeText={checkAbn} keyboardType="number-pad" hint={abn && !isValidAbn(abn) ? "That ABN isn't valid yet." : undefined} />
            {biz ? <Card accent={C.green}><Text style={{ fontWeight: "700" }}>{biz.name}</Text><P muted small>ABN {formatAbn(abn)} · {biz.gst ? "GST registered" : "Not registered for GST"}</P></Card> : null}
            <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
            <Field label="Site postcode" value={postcode} onChangeText={setPostcode} keyboardType="number-pad" />
          </Section>
          <Choice value={marketing ? "y" : null} onChange={() => setMarketing(!marketing)} options={[{ value: "y", label: "Send me app-only deals (optional)" }]} />
        </>
      ) : null}
      <ErrorNote error={error} />
      <Button title="Create account" onPress={submit} loading={busy} disabled={!name || !email || password.length < 10 || (!params.invite && !isValidAbn(abn))} />
      <P muted small>Service messages (quotes, orders, support) are always on. Marketing is your choice and you can change it any time.</P>
    </Screen>
  );
}
