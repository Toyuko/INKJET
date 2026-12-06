/** Shop — categories in plan order, search, request any machine. No prices here (prices only from /v1/prices). */
import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { api, authClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, Card, Empty, ErrorNote, Field, Loading, P, Screen, Section } from "@/components/ui";

export default function Shop() {
  const session = authClient.useSession();
  const [q, setQ] = useState("");
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.catalogue.categories() });
  const search = useQuery({ queryKey: ["search", q], queryFn: () => api.catalogue.products({ q }), enabled: q.trim().length > 1 });
  const searching = q.trim().length > 1;

  return (
    <Screen>
      <Field label="Search" placeholder="SPH, carton taper, cartridge, denester…" value={q} onChangeText={setQ} autoCorrect={false} />
      {!session.data ? (
        <Card accent={C.green}>
          <Text style={{ fontWeight: "700" }}>Sign in to request your account pricing</Text>
          <P muted small>Catalogue is open to everyone. Prices only appear after sign-in when your account is permitted — never on public browse.</P>
          <Button title="Sign in" kind="dark" onPress={() => router.push("/(auth)/sign-in")} />
        </Card>
      ) : null}
      <Button title="Open quote cart" kind="outline" onPress={() => router.push("/quote/request")} />

      {searching ? (
        <Section title="Results">
          {search.isLoading ? <Loading /> : null}
          <ErrorNote error={search.error} />
          {!search.isLoading && !(search.data ?? []).length ? (
            <Empty title="No matches" body="Try another model or category name, or request any machine." action={<Button title="Request any machine" kind="outline" onPress={() => router.push("/rfq")} />} />
          ) : null}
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
        <>
          <ErrorNote error={cats.error} />
          {(cats.data ?? []).map((c) => (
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
          ))}
        </>
      )}
    </Screen>
  );
}
