/** My line (v3.3 5.1): the packaging machine a printer is fitted to, and who supplied it. */
import { useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { Button, Card, Choice, ErrorNote, Field, Loading, P, Screen, Section } from "@/components/ui";

const TYPE_LABELS: Record<string, string> = {
  vffs_bagger: "Vertical bagger (VFFS)", flow_wrapper: "Flow wrapper", thermoformer: "Thermoformer", tray_sealer: "Tray sealer",
  filler: "Filler", labeller: "Labeller", carton_taper: "Carton taper", conveyor: "Conveyor", other: "Other",
};

export default function LineMachine() {
  const { printerId } = useLocalSearchParams<{ printerId: string }>();
  const q = useQuery({ queryKey: ["v33-line", printerId], queryFn: () => api.v33.lineMachine(printerId!), enabled: Boolean(printerId) });
  const [type, setType] = useState<string | null>(null);
  const [f, setF] = useState({ brand: "", model: "", supplierName: "", supplierContact: "" });
  const save = useMutation({
    mutationFn: () => {
      const trim = (s: string) => s.trim() || undefined;
      return api.v33.addLineMachine(printerId!, { machineType: type!, brand: trim(f.brand), model: trim(f.model), supplierName: trim(f.supplierName), supplierContact: trim(f.supplierContact) });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["v33-line", printerId] });
      void queryClient.invalidateQueries({ queryKey: ["v33-rewards"] });
      setType(null);
      setF({ brand: "", model: "", supplierName: "", supplierContact: "" });
    },
  });
  if (q.isLoading) return <Loading />;
  const machines = q.data?.machines ?? [];
  return (
    <Screen keyboard>
      <ErrorNote error={q.error} />
      {machines.length ? (
        <Section title="On this printer's line">
          {machines.map((m) => (
            <Card key={m.id}>
              <Text style={{ fontWeight: "700" }}>{TYPE_LABELS[m.machineType] ?? m.machineType}{m.brand ? ` · ${m.brand}` : ""}{m.model ? ` ${m.model}` : ""}</Text>
              {m.supplierName ? <P muted small>Supplied by {m.supplierName}</P> : null}
            </Card>
          ))}
        </Section>
      ) : null}
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>{machines.length ? "Add another machine" : "What is this printer fitted to?"}</Text>
        <Choice value={type} options={(q.data?.machineTypes ?? Object.keys(TYPE_LABELS)).map((v) => ({ value: v, label: TYPE_LABELS[v] ?? v }))} onChange={setType} />
        <Field label="Brand" value={f.brand} onChangeText={(v) => setF({ ...f, brand: v })} />
        <Field label="Model" value={f.model} onChangeText={(v) => setF({ ...f, model: v })} />
        <Field label="Who supplied it?" value={f.supplierName} onChangeText={(v) => setF({ ...f, supplierName: v })} hint="Optional. Helps us support the whole line." />
        <Field label="Supplier contact" value={f.supplierContact} onChangeText={(v) => setF({ ...f, supplierContact: v })} />
        <ErrorNote error={save.error} />
        <Button title="Save" disabled={!type} loading={save.isPending} onPress={() => save.mutate()} />
      </Card>
      <P muted small>The first machine you add for each printer earns points once INKJETPRINT checks it.</P>
      <Button title="Done" kind="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
