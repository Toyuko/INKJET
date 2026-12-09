/** Refer a business (v3.3 section 4): type A customer, B supplier, C seller. Contact only with consent (H6). */
import { useState } from "react";
import { Alert, Share, Switch, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isTermsRequired, REFERRAL_STAGE_LABELS, type V33ReferralInput } from "@ijp/api-client";
import { api, queryClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { TermsGate } from "@/components/TermsGate";
import { Button, Card, Choice, ErrorNote, Field, P, Pill, Screen, Section } from "@/components/ui";

const TYPES = [
  { value: "A" as const, label: "A business that could use our printers" },
  { value: "B" as const, label: "One of my suppliers" },
  { value: "C" as const, label: "Someone who could sell for INKJETPRINT" },
];

export default function Refer() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<"A" | "B" | "C">(params.type === "B" || params.type === "C" ? params.type : "A");
  const [f, setF] = useState({ businessName: "", contactName: "", email: "", phone: "", abn: "", note: "" });
  const [consent, setConsent] = useState(false);
  const [gate, setGate] = useState(false);
  const list = useQuery({ queryKey: ["v33-referrals"], queryFn: () => api.v33.referrals() });
  const rewards = useQuery({ queryKey: ["v33-rewards"], queryFn: () => api.v33.rewards() });

  const send = useMutation({
    mutationFn: () => {
      const b: V33ReferralInput = { type, businessName: f.businessName.trim(), contactConsent: consent };
      if (f.contactName.trim()) b.contactName = f.contactName.trim();
      if (f.email.trim()) b.email = f.email.trim();
      if (f.phone.trim()) b.phone = f.phone.trim();
      if (f.abn.trim()) b.abn = f.abn.trim();
      if (f.note.trim()) b.note = f.note.trim();
      return api.v33.refer(b);
    },
    onError: (e) => {
      if (isTermsRequired(e)) setGate(true);
    },
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ["v33-referrals"] });
      void queryClient.invalidateQueries({ queryKey: ["v33-rewards"] });
      setF({ businessName: "", contactName: "", email: "", phone: "", abn: "", note: "" });
      setConsent(false);
      if (r.shareLink) {
        Alert.alert("Referral sent", "We won't contact them without their OK. Send them your link so they can sign up themselves.", [
          { text: "Later" },
          { text: "Share my link", onPress: () => void Share.share({ message: r.shareLink! }) },
        ]);
      } else Alert.alert("Referral sent", r.message);
    },
  });

  const programme = rewards.data?.programme;
  const canSend = f.businessName.trim().length >= 2 && (f.email.trim() || f.phone.trim());

  return (
    <Screen>
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>Who are you referring?</Text>
        <Choice value={type} options={TYPES} onChange={setType} />
        {type === "C" && programme ? (
          <P muted small>
            Sellers are approved by INKJETPRINT first. Once their first sale is paid you can earn a Partner Rate of {programme.partnerRatePercent}% off your own consumables, kept while they stay active (a sale within {programme.partnerRateActiveWindowMonths} months). No income is promised.
          </P>
        ) : null}
      </Card>
      <Card>
        <Field label="Business name" value={f.businessName} onChangeText={(v) => setF({ ...f, businessName: v })} />
        <Field label="Contact name" value={f.contactName} onChangeText={(v) => setF({ ...f, contactName: v })} autoComplete="name" />
        <Field label="Email" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Phone" value={f.phone} onChangeText={(v) => setF({ ...f, phone: v })} keyboardType="phone-pad" hint="Phone or email is needed." />
        <Field label="ABN (if you know it)" value={f.abn} onChangeText={(v) => setF({ ...f, abn: v })} keyboardType="number-pad" />
        <Field label="Anything we should know?" value={f.note} onChangeText={(v) => setF({ ...f, note: v })} multiline />
        <View style={{ flexDirection: "row", alignItems: "center", gap: S.md, minHeight: 44 }}>
          <Switch value={consent} onValueChange={setConsent} accessibilityLabel="They have agreed to be contacted by INKJETPRINT" trackColor={{ true: C.green }} />
          <Text style={{ flex: 1 }}>They've agreed to INKJETPRINT contacting them</Text>
        </View>
        {!consent ? <P muted small>Without their OK we won't contact them. You'll get your link to send them instead.</P> : null}
        <ErrorNote error={send.error && !isTermsRequired(send.error) ? send.error : null} />
        <Button title="Send referral" disabled={!canSend} loading={send.isPending} onPress={() => send.mutate()} />
      </Card>

      <Section title="Your referrals">
        {(list.data?.referrals ?? []).length === 0 ? <P muted>No referrals yet.</P> : null}
        {(list.data?.referrals ?? []).map((r) => (
          <Card key={r.id}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: S.sm }}>
              <Text style={{ fontWeight: "700", flex: 1 }}>{r.businessName}</Text>
              <Pill label={REFERRAL_STAGE_LABELS[r.stage] ?? r.stage} colour={r.stage === "rejected" ? C.alarm : C.dark} />
            </View>
            <P muted small>{r.code} · Type {r.type} · {new Date(r.createdAt).toLocaleDateString("en-AU")}</P>
          </Card>
        ))}
      </Section>
      {programme ? <P muted small>Up to {programme.qualifiedMaxPerSeason} qualified referrals earn rewards each season. Rewards go to your business account, not to you personally.</P> : null}
      <Button title="Back to Rewards" kind="ghost" onPress={() => router.back()} />

      <TermsGate set="rewards_referrals" visible={gate} onClose={() => setGate(false)} onAccepted={() => { setGate(false); send.mutate(); }} />
    </Screen>
  );
}
