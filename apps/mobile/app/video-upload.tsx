/** Upload a video of the printer running (15 s – 3 min) for a reward — plan 11.3. */
import { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { pickMedia, recordVideo } from "@/lib/upload";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

export default function VideoUpload() {
  const params = useLocalSearchParams<{ equipmentId?: string }>();
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list() });
  const [equipmentId, setEquipmentId] = useState<string | null>(params.equipmentId ?? null);
  const [product, setProduct] = useState("");
  const [speed, setSpeed] = useState("");
  const [perm, setPerm] = useState<"internal" | "anonymous_public" | "public_with_name" | "case_study">("anonymous_public");
  const [consent, setConsent] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = useMutation({
    mutationFn: () => api.videos.submit({ storageKey: key!, equipmentId: equipmentId ?? undefined, product, lineSpeed: speed, permissionLevel: perm, consentPeopleShown: true }),
    onSuccess: () => {
      Alert.alert("Thanks!", "We'll review it and let you know. Once approved you pick your reward.");
      router.back();
    },
  });
  const get = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    try {
      const k = await fn();
      if (k) setKey(k);
    } catch (e) {
      Alert.alert("Video", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Card accent={C.green}>
        <P>Show the printer running and a clear close-up of the printed code. 15 seconds to 3 minutes.</P>
        <P muted small>The reward is for sharing footage — the same whatever you say.</P>
      </Card>
      <Button title={key ? "Video ready ✓ — record again" : "Record video"} loading={busy} onPress={() => get(() => recordVideo("video"))} />
      <Button title="Pick from camera roll" kind="outline" onPress={() => get(() => pickMedia("video", "videos"))} />
      <Section title="Which printer">
        <Choice value={equipmentId} onChange={setEquipmentId} options={(printers.data ?? []).map((p) => ({ value: p.id, label: `${p.model} · ${p.serial}` }))} />
      </Section>
      <Field label="Product being coded" value={product} onChangeText={setProduct} />
      <Field label="Line speed" value={speed} onChangeText={setSpeed} />
      <Section title="How can we use it?">
        <Choice value={perm} onChange={setPerm} options={[{ value: "internal", label: "Internal only" }, { value: "anonymous_public", label: "Public, no business name" }, { value: "public_with_name", label: "Public with our name" }, { value: "case_study", label: "Featured case study" }]} />
      </Section>
      <Choice value={consent ? "y" : null} onChange={() => setConsent(!consent)} options={[{ value: "y", label: "I'm allowed to share this and anyone shown has agreed" }]} />
      <ErrorNote error={submit.error} />
      <Button title="Submit video" disabled={!key || !consent} loading={submit.isPending} onPress={() => submit.mutate()} />
    </Screen>
  );
}
