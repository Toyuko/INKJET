/** Product page — plan 07.2: gallery, specs, compatibility, brochure, videos, then the actions for its price mode. */
import { useEffect } from "react";
import { Alert, Share, Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Image } from "expo-image";
import { useMutation, useQuery } from "@tanstack/react-query";
import { WORDING } from "@ijp/shared";
import { api } from "@/lib/api";
import { cart } from "@/lib/cart";
import { C, S } from "@/lib/theme";
import { Button, Card, ErrorNote, Loading, P, PriceTag, Row, Screen, Section } from "@/components/ui";

export default function Product() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const nav = useNavigation();
  const p = useQuery({ queryKey: ["product", slug], queryFn: () => api.catalogue.product(slug) });
  const price = useQuery({ queryKey: ["price", p.data?.id], queryFn: () => api.prices.get([p.data!.id]), enabled: Boolean(p.data) });
  const getMyPrice = useMutation({
    mutationFn: () => api.quotes.getMyPrice(p.data!.id),
    onSuccess: (r) => (r.route === "auto" ? router.push(`/quotes/${r.id}`) : Alert.alert("Request sent", "We'll check it and send your quote today.")),
  });
  useEffect(() => nav.setOptions({ title: p.data?.name ?? "" }), [p.data?.name]);
  if (!p.data) return <Loading />;
  const d = p.data;
  const view = price.data?.[0]?.view;

  return (
    <Screen padded={false}>
      {d.imageUrl ? <Image source={{ uri: d.imageUrl }} style={{ width: "100%", aspectRatio: 1.3, backgroundColor: "#fff" }} contentFit="contain" /> : null}
      <View style={{ padding: S.lg, gap: S.md }}>
        <Text style={{ fontSize: 22, fontWeight: "800" }}>{d.name}</Text>
        <P>{d.shortDescription}</P>
        <PriceTag view={view} onGetMyPrice={() => getMyPrice.mutate()} />
        <ErrorNote error={getMyPrice.error} />
        <Row>
          {view?.kind === "rrp_and_yours" || view?.kind === "rrp" || view?.kind === "request_quote" || view?.kind === "get_my_price" ? (
            <View style={{ flex: 1 }}><Button title="Add to quote" onPress={() => { cart.add(d.id, d.name); router.push("/quote/request"); }} /></View>
          ) : (
            <View style={{ flex: 1 }}><Button title="Request a quote" onPress={() => { cart.add(d.id, d.name); router.push("/quote/request"); }} /></View>
          )}
          <View style={{ flex: 1 }}><Button title="Share" kind="outline" onPress={() => Share.share({ message: `${d.name} — ${d.shareUrl}` })} /></View>
        </Row>
        {d.trialEligible ? <Button title="Request a 21-day free trial" kind="dark" onPress={() => router.push({ pathname: "/trial", params: { productId: d.id, kind: "trial" } })} /> : null}
        {d.kind === "printer" || d.kind === "machine" ? <Button title="Send us your product — free sample print" kind="outline" onPress={() => router.push({ pathname: "/trial", params: { productId: d.id, kind: "sample_print" } })} /> : null}
        {d.kind === "printer" ? <Button title="Trade in my old coder" kind="ghost" onPress={() => router.push("/trade-in")} /> : null}

        {d.keySpecs.length ? (
          <Section title="Key specs">
            <Card>{d.keySpecs.map((s) => <P key={s} small>• {s}</P>)}</Card>
          </Section>
        ) : null}
        {d.compatibleWith.length ? (
          <Section title="Works with">
            <Card>{d.compatibleWith.map((s) => <P key={s} small>• {s}</P>)}</Card>
          </Section>
        ) : null}
        {d.kind === "consumable" ? <Card accent={C.amber}><P small>{WORDING.cartridgeCare}</P><P small muted>{WORDING.cartridgeWarranty}</P></Card> : d.warrantyText && d.kind === "printer" ? <P muted small>{WORDING.printerWarranty}</P> : null}
        {d.dangerousGoods ? <P muted small>Dangerous goods freight rules may apply. Safety data sheet in Downloads.</P> : null}
        {d.brochure ? <Button title="Brochure (PDF)" kind="outline" onPress={async () => router.push({ pathname: "/support/downloads" })} /> : null}
      </View>
    </Screen>
  );
}
