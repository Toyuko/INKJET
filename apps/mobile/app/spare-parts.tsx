/** Spare parts — thumbnail, part number and name; filter by model; ordered by reviewed quote (decision 31). */
import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { S } from "@/lib/theme";
import { Button, Card, Choice, Loading, P, Screen } from "@/components/ui";

export default function SpareParts() {
  const [model, setModel] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["spares", model], queryFn: () => api.catalogue.spareParts(model ?? undefined) });
  return (
    <Screen>
      <Choice value={model} onChange={(v) => setModel(v === model ? null : v)} options={["X1", "Type H", "HI-Pro", "SPH"].map((m) => ({ value: m, label: m }))} />
      {q.isLoading ? <Loading /> : null}
      {(q.data ?? []).map((p) => (
        <Card key={p.partNumber} style={{ flexDirection: "row", gap: S.md, alignItems: "center" }}>
          {p.thumbUrl ? <Image source={{ uri: p.thumbUrl }} style={{ width: 56, height: 56, borderRadius: 6 }} /> : <View style={{ width: 56, height: 56 }} />}
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800" }}>{p.partNumber} · {p.name}</Text>
            <P muted small>Fits {p.fits.join(", ")}</P>
          </View>
          <Button title="Request" kind="outline" onPress={() => router.push({ pathname: "/rfq", params: { category: "spare parts", description: `${p.partNumber} ${p.name}` } })} />
        </Card>
      ))}
      <P muted small>Choose "Supply and fit" or "Supply for our technician" on the request. INKJETPRINT confirms the part number on the quote.</P>
    </Screen>
  );
}
