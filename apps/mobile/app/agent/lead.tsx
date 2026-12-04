import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { isValidAbn } from "@ijp/shared";
import { api, queryClient } from "@/lib/api";
import { takePhoto } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, P, Screen } from "@/components/ui";

export default function Lead() {
  const [f, setF] = useState({ businessName: "", abn: "", contactName: "", email: "", phone: "", industry: "", need: "" });
  const [source, setSource] = useState<"agent" | "store_walk" | "event">("agent");
  const [photos, setPhotos] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const abnOk = !f.abn || isValidAbn(f.abn);
  const send = useMutation({
    mutationFn: () =>
      api.agents.addLead({
        businessName: f.businessName.trim(),
        abn: f.abn || undefined,
        contactName: f.contactName.trim() || undefined,
        email: f.email.trim() || undefined,
        phone: f.phone.trim() || undefined,
        industry: f.industry.trim() || undefined,
        need: f.need.trim() || undefined,
        photoKeys: photos,
        source,
      }),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ["agent-leads"] });
      void queryClient.invalidateQueries({ queryKey: ["agent-dash"] });
      Alert.alert(r.status === "conflict" ? "Already registered" : "Lead registered", r.message);
      router.back();
    },
  });
  return (
    <Screen>
      <P muted small>First valid ABN or work email domain wins while a lead is protected. You can't register your own business.</P>
      <Choice value={source} onChange={setSource} options={[{ value: "agent", label: "My contact" }, { value: "store_walk", label: "Seen in a store" }, { value: "event", label: "Event" }]} />
      <Field label="Business name" value={f.businessName} onChangeText={set("businessName")} />
      <Field label="ABN" value={f.abn} onChangeText={set("abn")} keyboardType="number-pad" hint={!abnOk ? "That ABN isn't valid yet." : undefined} />
      <Field label="Contact" value={f.contactName} onChangeText={set("contactName")} />
      <Field label="Email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Phone" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" />
      <Field label="Industry" value={f.industry} onChangeText={set("industry")} />
      <Field label="What they need" value={f.need} onChangeText={set("need")} multiline placeholder="e.g. still using a sticker gun on their pouches" />
      <Button title={`Photo of the product (${photos.length})`} kind="outline" onPress={async () => { const k = await takePhoto("lead"); if (k) setPhotos((p) => [...p, k]); }} />
      <ErrorNote error={send.error} />
      <Button title="Register lead" disabled={f.businessName.trim().length < 2 || !abnOk} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
