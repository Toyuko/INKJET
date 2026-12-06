/** Quote request from the cart. The server prices it, routes it (automatic or reviewed) and creates the Xero quote. */
import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, authClient, queryClient } from "@/lib/api";
import { cart, useCart } from "@/lib/cart";
import { C } from "@/lib/theme";
import { Banner, Button, Card, Choice, Empty, ErrorNote, Field, P, Row, Screen, Section } from "@/components/ui";

export default function QuoteRequest() {
  const session = authClient.useSession();
  const items = useCart();
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites(), enabled: Boolean(session.data) });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: Boolean(session.data) });
  const [siteId, setSiteId] = useState<string | null>(null);
  const [voucherId, setVoucherId] = useState<string | null>(null);
  const [useCredit, setUseCredit] = useState(false);
  const [notes, setNotes] = useState("");
  const send = useMutation({
    mutationFn: () =>
      api.quotes.request({
        source: "catalogue",
        items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
        siteId: siteId ?? undefined,
        voucherIds: voucherId ? [voucherId] : [],
        useReferralCredit: useCredit,
        notes: notes.trim() || undefined,
      }),
    onSuccess: (r) => {
      cart.clear();
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
      if (r.route === "auto") {
        Alert.alert("Quote ready", r.totalCents != null ? "Your priced quote is ready to review." : "Your quote is ready.", [
          { text: "View quote", onPress: () => router.replace(`/quotes/${r.id}`) },
        ]);
      } else {
        Alert.alert(
          "Request sent",
          "We'll check this and send your quote the same business day. First quotes and special items are always reviewed.",
          [
            { text: "My quotes", onPress: () => router.replace("/quotes") },
            { text: "OK", onPress: () => router.replace("/quotes") },
          ],
        );
      }
    },
  });

  if (!session.data) {
    return (
      <Screen>
        <Empty
          title="Sign in to request a quote"
          body="Quotes are priced on the server after we check your account permissions."
          action={<Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} />}
        />
      </Screen>
    );
  }

  if (!items.length) {
    return (
      <Screen>
        <Empty title="Nothing to quote yet" body="Add products from the shop. Prices are calculated when you submit — not on this screen." action={<Button title="Go to the shop" onPress={() => router.push("/(tabs)/shop")} />} />
      </Screen>
    );
  }

  return (
    <Screen keyboard>
      <Banner
        tone="info"
        title="Server-priced quote request"
        body="This screen never calculates prices. Status after submit reflects the real API response (ready vs staff review). Xero draft creation depends on staging Xero configuration."
      />
      <Section title="Items">
        {items.map((i) => (
          <Card key={i.productId}>
            <Text style={{ fontWeight: "700" }}>{i.name}</Text>
            <Row>
              <Button title="−" kind="outline" onPress={() => cart.setQty(i.productId, i.qty - 1)} />
              <Text style={{ fontSize: 18, fontWeight: "800", minWidth: 40, textAlign: "center" }}>{i.qty}</Text>
              <Button title="+" kind="outline" onPress={() => cart.setQty(i.productId, i.qty + 1)} />
              <Button title="Remove" kind="ghost" onPress={() => cart.remove(i.productId)} />
            </Row>
          </Card>
        ))}
      </Section>
      {(sites.data ?? []).length ? (
        <Section title="Deliver to">
          <Choice value={siteId} onChange={setSiteId} options={(sites.data ?? []).map((s) => ({ value: s.id, label: s.name }))} />
        </Section>
      ) : null}
      {(rewards.data?.vouchers ?? []).length ? (
        <Section title="Use a voucher">
          <Choice value={voucherId} onChange={(v) => setVoucherId(v === voucherId ? null : v)} options={(rewards.data?.vouchers ?? []).map((v) => ({ value: v.id, label: v.label }))} />
          <P muted small>One percentage voucher per printer. No discounts on ink or cartridges except a video reward ink voucher.</P>
        </Section>
      ) : null}
      {(rewards.data?.creditCents ?? 0) > 0 ? (
        <Choice
          value={useCredit ? "y" : null}
          onChange={() => setUseCredit(!useCredit)}
          options={[{ value: "y", label: `Use referral credit ($${((rewards.data?.creditCents ?? 0) / 100).toFixed(0)}) — not on ink` }]}
        />
      ) : null}
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline placeholder="Delivery timing, line speed, substrate…" />
      <ErrorNote error={send.error} />
      <Button title="Request quote" onPress={() => send.mutate()} loading={send.isPending} />
      <View>
        <P muted small>Standard items for approved accounts arrive as a Xero quote within seconds. Everything else is checked and sent the same business day.</P>
      </View>
      <Text style={{ color: C.muted, fontSize: 12 }}>Prices ex GST. GST shown on the quote.</Text>
    </Screen>
  );
}
