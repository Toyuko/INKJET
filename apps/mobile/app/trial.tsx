/** One form, three outcomes: request a printer, 21-day free trial, or sample print (plan 07.3). */
import { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { pickMedia } from "@/lib/upload";
import { Button, Choice, ErrorNote, Field, P, Screen, Section } from "@/components/ui";

export default function Trial() {
  const params = useLocalSearchParams<{ productId?: string; kind?: "printer_request" | "trial" | "sample_print" }>();
  const qc = useQueryClient();
  const existing = useQuery({ queryKey: ["trials"], queryFn: () => api.trials.list() });
  const [kind, setKind] = useState<"printer_request" | "trial" | "sample_print">(params.kind ?? "printer_request");
  const [what, setWhat] = useState("");
  const [material, setMaterial] = useState("");
  const [height, setHeight] = useState("");
  const [speed, setSpeed] = useState("");
  const [movement, setMovement] = useState("");
  const [agree, setAgree] = useState(false);
  const [media, setMedia] = useState<string[]>([]);
  const send = useMutation({
    mutationFn: () => api.trials.create({ kind, productId: params.productId, details: { whatToPrint: what, packagingMaterial: material, printHeight: height, lineSpeed: speed, howItMoves: movement }, mediaKeys: media, agreementVersion: kind === "trial" ? "2026-11" : undefined }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["trials"] });
      Alert.alert("Request sent", kind === "sample_print" ? "We'll email how to send us your product. Results come back as photos and video here." : "We'll be in touch today.");
      router.back();
    },
  });
  return (
    <Screen>
      {(existing.data?.length ?? 0) > 0 ? (
        <Section title="Your requests">
          {existing.data!.slice(0, 5).map((r) => (
            <P key={r.id} small>
              {r.kind.replace(/_/g, " ")} — {r.status}
              {r.dueOn ? ` · due ${new Date(r.dueOn).toLocaleDateString("en-AU")}` : ""}
            </P>
          ))}
          <ErrorNote error={existing.error} />
        </Section>
      ) : null}
      <Choice value={kind} onChange={setKind} options={[{ value: "printer_request", label: "Recommend a printer" }, { value: "trial", label: "21-day free trial" }, { value: "sample_print", label: "Sample print" }]} />
      <Field label="What do you need to print?" value={what} onChangeText={setWhat} placeholder="Best before, batch, 2D code…" />
      <Field label="Packaging material" value={material} onChangeText={setMaterial} placeholder="Carton, pouch, glass, film…" />
      <Field label="Print height" value={height} onChangeText={setHeight} placeholder="e.g. 12.7 mm" />
      <Field label="Line speed" value={speed} onChangeText={setSpeed} placeholder="e.g. 30 m/min" />
      <Field label="How the product moves" value={movement} onChangeText={setMovement} placeholder="Conveyor, by hand, labeller…" />
      <Section title={`Photos or video (${media.length})`}>
        <Button title="Add photo or video of the product and line" kind="outline" onPress={async () => { const k = await pickMedia("trial"); if (k) setMedia((m) => [...m, k]); }} />
      </Section>
      {kind === "trial" ? (
        <>
          <P small>21 days. INKJETPRINT pays outbound freight; you pay return freight unless you buy. One starter cartridge. One active trial per business.</P>
          <Choice value={agree ? "y" : null} onChange={() => setAgree(!agree)} options={[{ value: "y", label: "I accept the trial agreement" }]} />
        </>
      ) : null}
      <ErrorNote error={send.error} />
      <Button title="Send" disabled={kind === "trial" && !agree} loading={send.isPending} onPress={() => send.mutate()} />
    </Screen>
  );
}
