import { useState } from "react";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { pickMedia } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, Screen, Section } from "@/components/ui";

type T = "ink" | "printer_problem" | "printer" | "machinery" | "spare_parts" | "training_service" | "other";

export default function NewRequest() {
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list() });
  const [type, setType] = useState<T>("ink");
  const [equipmentId, setEquipmentId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [qty, setQty] = useState("2");
  const [urgency, setUrgency] = useState<"line_stopped" | "running_with_problem" | "question">("running_with_problem");
  const [description, setDescription] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const send = useMutation({
    mutationFn: () => api.team.create({ type, title: title || (type === "ink" ? "Need ink" : "Request"), equipmentId: equipmentId ?? undefined, qty: type === "ink" ? Number(qty) || 1 : undefined, urgency: type === "printer_problem" ? urgency : undefined, description, mediaKeys: media }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["team-requests"] });
      router.back();
    },
  });
  return (
    <Screen>
      <Choice value={type} onChange={setType} options={[{ value: "ink", label: "Ink / cartridges" }, { value: "printer_problem", label: "Printer problem" }, { value: "printer", label: "Another printer" }, { value: "machinery", label: "Machinery" }, { value: "spare_parts", label: "Spare parts" }, { value: "training_service", label: "Training / service" }, { value: "other", label: "Other" }]} />
      <Section title="Which printer">
        <Choice value={equipmentId} onChange={setEquipmentId} options={(printers.data ?? []).map((p) => ({ value: p.id, label: `${p.line ?? ""} ${p.model}`.trim() }))} />
      </Section>
      <Field label="Short title" value={title} onChangeText={setTitle} placeholder={type === "ink" ? "Down to 2 cartridges on Line 1" : "What do you need?"} />
      {type === "ink" ? <Field label="How many cartridges" value={qty} onChangeText={setQty} keyboardType="number-pad" /> : null}
      {type === "printer_problem" ? <Choice value={urgency} onChange={setUrgency} options={[{ value: "line_stopped", label: "Line stopped" }, { value: "running_with_problem", label: "Running with a problem" }, { value: "question", label: "Question" }]} /> : null}
      <Field label="Details" value={description} onChangeText={setDescription} multiline />
      <Button title={`Add photo or video (${media.length})`} kind="outline" onPress={async () => { const k = await pickMedia("chat"); if (k) setMedia((m) => [...m, k]); }} />
      <ErrorNote error={send.error} />
      <Button title="Send to my manager" loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
