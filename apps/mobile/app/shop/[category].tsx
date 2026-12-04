import { Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/lib/api";
import { S } from "@/lib/theme";
import { Card, Loading, P, PriceTag, Screen } from "@/components/ui";

export default function Category() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const nav = useNavigation();
  const products = useQuery({ queryKey: ["products", category], queryFn: () => api.catalogue.products({ category }) });
  const prices = useQuery({ queryKey: ["prices", category], queryFn: () => api.prices.get((products.data ?? []).map((p) => p.id)), enabled: Boolean(products.data?.length) });
  useEffect(() => nav.setOptions({ title: products.data?.[0]?.category ?? "Shop" }), [products.data]);
  if (products.isLoading) return <Loading />;
  return (
    <Screen>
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
