/** Trade-in any brand (plan 07.4). The value is never shown here — it appears on the reviewed quote, subject to inspection. */
import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { recordVideo, takePhoto } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

export default function TradeIn() {
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [serial, setSerial] = useState("");
  const [condition, setCondition] = useState("");
  const [reason, setReason] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [owns, setOwns] = useState(false);
  const send = useMutation({
    mutationFn: () => api.tradeIns.create({ brand, model, year: Number(year) || undefined, serial, condition, reason, mediaKeys: media, ownershipConfirmed: owns, noFinanceConfirmed: owns }),
    onSuccess: () => {
      Alert.alert("Thanks", "We'll value it and add it to your printer quote, subject to inspection.");
      router.back();
    },
  });
  return (
    <Screen>
      <Choice value={brand || null} onChange={setBrand} options={["Videojet", "Domino", "Markem-Imaje", "Linx", "ANSER", "Other"].map((b) => ({ value: b, label: b }))} />
      <Field label="Model" value={model} onChangeText={setModel} />
      <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
      <Field label="Serial" value={serial} onChangeText={setSerial} />
      <Field label="Condition and what it prints" value={condition} onChangeText={setCondition} multiline />
      <Field label="Why it's being replaced" value={reason} onChangeText={setReason} />
      <Section title={`Photos and video (${media.length})`}>
        <P muted small>Rating plate, front, printhead, and a short video of it running.</P>
        <Button title="Take photo" kind="outline" onPress={async () => { const k = await takePhoto("trade_in"); if (k) setMedia((m) => [...m, k]); }} />
        <Button title="Record video" kind="outline" onPress={async () => { const k = await recordVideo("trade_in"); if (k) setMedia((m) => [...m, k]); }} />
      </Section>
      <Choice value={owns ? "y" : null} onChange={() => setOwns(!owns)} options={[{ value: "y", label: "We own it and it isn't under finance" }]} />
      <ErrorNote error={send.error} />
      <Button title="Send for valuation" disabled={!brand || !model || media.length < 3 || !owns} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
