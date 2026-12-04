/** RFQ / "Request any machine" and "Upload a PO without a quote" — always reviewed (plan 05.4, 05.5). */
import { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { pickFile, pickMedia } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

const CATS = ["coders and printers", "labellers", "carton erectors, tapers and sealers", "conveyors", "denesters and bag feeders", "fillers", "cappers", "VFFS and flow wrappers", "tray and band sealers", "checkweighers and metal detectors", "laser markers", "complete end-of-line", "spare parts", "service", "other"];

export default function Rfq() {
  const params = useLocalSearchParams<{ category?: string; description?: string; po?: string }>();
  const [category, setCategory] = useState<string | null>(params.category ?? null);
  const [description, setDescription] = useState(params.description ?? "");
  const [speed, setSpeed] = useState("");
  const [space, setSpace] = useState("");
  const [budget, setBudget] = useState("");
  const [files, setFiles] = useState<{ key: string; name: string }[]>([]);
  const send = useMutation({
    mutationFn: () => api.rfqs.create({ category: category ?? "other", description, fields: { speed, space, budgetTiming: budget }, fileKeys: files.map((f) => f.key), poWithoutQuote: params.po === "1" }),
    onSuccess: () => {
      Alert.alert("Sent", "We'll reply in the request thread, or call you to book a video call or site visit.");
      router.back();
    },
  });
  return (
    <Screen>
      <Section title="What do you need?">
        <Choice value={category} onChange={setCategory} options={CATS.map((c) => ({ value: c, label: c[0]!.toUpperCase() + c.slice(1) }))} />
      </Section>
      <Field label="Product, pack and what it needs to do" multiline value={description} onChangeText={setDescription} />
      <Field label="Speed" value={speed} onChangeText={setSpeed} placeholder="e.g. 30 cartons/min" />
      <Field label="Space, power and air" value={space} onChangeText={setSpace} />
      <Field label="Budget and timing" value={budget} onChangeText={setBudget} />
      <Section title={`Files (${files.length})`}>
        <P muted small>Your RFQ, spec sheet, drawings, photos and videos of the product and line.</P>
        <Button title="Add a file" kind="outline" onPress={async () => { const f = await pickFile("rfq"); if (f) setFiles((x) => [...x, f]); }} />
        <Button title="Add a photo or video" kind="outline" onPress={async () => { const k = await pickMedia("rfq"); if (k) setFiles((x) => [...x, { key: k, name: "media" }]); }} />
      </Section>
      <ErrorNote error={send.error} />
      <Button title="Send request" disabled={description.trim().length < 5} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
