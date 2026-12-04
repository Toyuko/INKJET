/** Report a cartridge or printer problem — plan 10.2: serial label photo + Message 1 test print required for cartridges. */
import { useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { pickMedia, takePhoto } from "@/lib/upload";
import { C } from "@/lib/theme";
import { Button, Card, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

export default function Report() {
  const params = useLocalSearchParams<{ consolePrinterId?: string; equipmentId?: string }>();
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list() });
  const [equipmentId, setEquipmentId] = useState<string | null>(params.equipmentId || null);
  const [type, setType] = useState<"cartridge" | "printer" | "machine" | "question" | "loan_printer" | "onsite_visit">("cartridge");
  const [urgency, setUrgency] = useState<"line_stopped" | "running_with_problem" | "question">("running_with_problem");
  const [description, setDescription] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [serialPhoto, setSerialPhoto] = useState<string | null>(null);
  const [testPhoto, setTestPhoto] = useState<string | null>(null);
  const [media, setMedia] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const send = useMutation({
    mutationFn: () => api.support.create({ problemType: type, urgency, description, equipmentId: equipmentId ?? undefined, consolePrinterId: params.consolePrinterId || undefined, errorCode: errorCode || undefined, cartridgeSerialPhotoKey: serialPhoto ?? undefined, testPrintPhotoKey: testPhoto ?? undefined, mediaKeys: media }),
    onSuccess: (r) => router.replace(`/support/ticket/${r.id}`),
  });
  const photo = async (set: (k: string) => void, purpose: "ticket") => {
    setBusy(true);
    try {
      const k = await takePhoto(purpose);
      if (k) set(k);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Section title="Which printer">
        <Choice value={equipmentId} onChange={setEquipmentId} options={(printers.data ?? []).map((p) => ({ value: p.id, label: `${p.model} · ${p.serial}` }))} />
      </Section>
      <Section title="What's wrong">
        <Choice value={type} onChange={setType} options={[{ value: "cartridge", label: "Cartridge" }, { value: "printer", label: "Printer" }, { value: "machine", label: "Machine" }, { value: "question", label: "Question" }, { value: "loan_printer", label: "Loan printer" }, { value: "onsite_visit", label: "On-site visit" }]} />
        <Choice value={urgency} onChange={setUrgency} options={[{ value: "line_stopped", label: "Line stopped" }, { value: "running_with_problem", label: "Running with a problem" }, { value: "question", label: "Question" }]} />
        <Field label="Describe it" multiline value={description} onChangeText={setDescription} placeholder="What happened and when it started" />
        <Field label="Error code or light (if any)" value={errorCode} onChangeText={setErrorCode} placeholder="0x40B2 or Red — 6" autoCapitalize="characters" />
      </Section>
      {type === "cartridge" ? (
        <Section title="Required for cartridges">
          <Card accent={serialPhoto ? C.green : C.amber}>
            <Text style={{ fontWeight: "700" }}>Photo of the serial label on the side of the cartridge</Text>
            <Button title={serialPhoto ? "Retake" : "Take photo"} kind="outline" loading={busy} onPress={() => photo(setSerialPhoto, "ticket")} />
          </Card>
          <Card accent={testPhoto ? C.green : C.amber}>
            <Text style={{ fontWeight: "700" }}>Photo of the Message 1 test print</Text>
            <Button title={testPhoto ? "Retake" : "Take photo"} kind="outline" loading={busy} onPress={() => photo(setTestPhoto, "ticket")} />
          </Card>
          <P muted small>Don't post a cartridge back until we approve the return.</P>
        </Section>
      ) : null}
      <Button title={`Add photo or video (${media.length})`} kind="outline" onPress={async () => { const k = await pickMedia("ticket"); if (k) setMedia((m) => [...m, k]); }} />
      <ErrorNote error={send.error} />
      <Button title="Send to INKJETPRINT" disabled={description.trim().length < 5 || (type === "cartridge" && (!serialPhoto || !testPhoto))} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
