/** Category browse — product cards with server price views only (POST /v1/prices). No client-side pricing. */
import { Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, authClient } from "@/lib/api";
import { S } from "@/lib/theme";
import { Button, Card, Empty, ErrorNote, Loading, P, PriceTag, Screen } from "@/components/ui";

export default function Category() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const session = authClient.useSession();
  const nav = useNavigation();
  const products = useQuery({ queryKey: ["products", category], queryFn: () => api.catalogue.products({ category }) });
  // Prices only when signed in — server still enforces permission; UI never invents amounts.
  const prices = useQuery({
    queryKey: ["prices", category, session.data?.user.id],
    queryFn: () => api.prices.get((products.data ?? []).map((p) => p.id)),
    enabled: Boolean(session.data) && Boolean(products.data?.length),
  });
  useEffect(() => nav.setOptions({ title: products.data?.[0]?.category ?? "Shop" }), [products.data, nav]);

  if (products.isLoading) return <Loading />;
  if (products.error) {
    return (
      <Screen>
        <ErrorNote error={products.error} />
        <Button title="Try again" kind="outline" onPress={() => products.refetch()} />
      </Screen>
    );
  }
  if (!(products.data ?? []).length) {
    return <Screen><Empty title="Nothing in this category yet" body="Browse another category or request any machine." action={<Button title="Back to shop" onPress={() => router.back()} />} /></Screen>;
  }

  return (
    <Screen>
      {!session.data ? <P muted small>Sign in to see prices you're permitted to view. Catalogue cards never include amounts.</P> : null}
      <ErrorNote error={prices.error} />
      {(products.data ?? []).map((p) => (
        <Card key={p.id} onPress={() => router.push(`/product/${p.slug}`)} style={{ flexDirection: "row", gap: S.md }}>
          {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={{ width: 84, height: 84, borderRadius: 8, backgroundColor: "#f4f4f4" }} contentFit="contain" /> : <View style={{ width: 84, height: 84, borderRadius: 8, backgroundColor: "#f4f4f4" }} />}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontWeight: "800" }}>{p.name}</Text>
            <P muted small>{p.shortDescription}</P>
            <PriceTag view={prices.data?.find((x) => x.productId === p.id)?.view} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}
