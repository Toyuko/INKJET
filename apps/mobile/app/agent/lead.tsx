import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { takePhoto } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, Screen } from "@/components/ui";

export default function Lead() {
  const [f, setF] = useState({ businessName: "", abn: "", contactName: "", email: "", phone: "", industry: "", need: "" });
  const [source, setSource] = useState<"agent" | "store_walk" | "event">("agent");
  const [photos, setPhotos] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const send = useMutation({
    mutationFn: () => api.agents.addLead({ ...f, abn: f.abn || undefined, email: f.email || undefined, photoKeys: photos, source }),
    onSuccess: (r) => {
      Alert.alert(r.status === "conflict" ? "Already registered" : "Lead registered", r.message);
      router.back();
    },
  });
  return (
    <Screen>
      <Choice value={source} onChange={setSource} options={[{ value: "agent", label: "My contact" }, { value: "store_walk", label: "Seen in a store" }, { value: "event", label: "Event" }]} />
      <Field label="Business name" value={f.businessName} onChangeText={set("businessName")} />
      <Field label="ABN" value={f.abn} onChangeText={set("abn")} keyboardType="number-pad" />
      <Field label="Contact" value={f.contactName} onChangeText={set("contactName")} />
      <Field label="Email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Phone" value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" />
      <Field label="Industry" value={f.industry} onChangeText={set("industry")} />
      <Field label="What they need" value={f.need} onChangeText={set("need")} multiline placeholder="e.g. still using a sticker gun on their pouches" />
      <Button title={`Photo of the product (${photos.length})`} kind="outline" onPress={async () => { const k = await takePhoto("lead"); if (k) setPhotos((p) => [...p, k]); }} />
      <ErrorNote error={send.error} />
      <Button title="Register lead" disabled={f.businessName.length < 2} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
