/** Shop — categories in plan order, search, request any machine. No prices here (prices only from /v1/prices). */
import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Card, Field, Loading, P, Screen, Section } from "@/components/ui";

export default function Shop() {
  const [q, setQ] = useState("");
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.catalogue.categories() });
  const search = useQuery({ queryKey: ["search", q], queryFn: () => api.catalogue.products({ q }), enabled: q.trim().length > 1 });

  return (
    <Screen>
      <Field label="Search" placeholder="SPH, carton taper, cartridge, denester…" value={q} onChangeText={setQ} autoCorrect={false} />
      {q.trim().length > 1 ? (
        <Section title="Results">
          {(search.data ?? []).map((p) => (
            <Card key={p.id} onPress={() => router.push(`/product/${p.slug}`)} style={{ flexDirection: "row", gap: S.md, alignItems: "center" }}>
              {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={{ width: 56, height: 56, borderRadius: 6 }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "700" }}>{p.name}</Text>
                <P muted small>{p.category}</P>
              </View>
            </Card>
          ))}
        </Section>
      ) : cats.isLoading ? (
        <Loading />
      ) : (
        (cats.data ?? []).map((c) => (
          <Card
            key={c.id}
            onPress={() => router.push(c.slug === "spare-parts" ? "/spare-parts" : c.slug === "request-any-machine" ? "/rfq" : `/shop/${c.slug}`)}
            style={{ padding: 0, overflow: "hidden" }}
          >
            {c.bannerUrl ? <Image source={{ uri: c.bannerUrl }} style={{ width: "100%", height: 110 }} contentFit="cover" /> : <View style={{ height: 8, backgroundColor: C.green }} />}
            <View style={{ padding: S.lg, flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "800", fontSize: 16 }}>{c.name}</Text>
              <Text style={{ color: C.muted }}>{c.slug === "request-any-machine" ? "RFQ" : c.productCount}</Text>
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
