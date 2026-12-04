/** Quote request from the cart. The server prices it, routes it (automatic or reviewed) and creates the Xero quote. */
import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { cart, useCart } from "@/lib/cart";
import { C } from "@/lib/theme";
import { Button, Card, Choice, Empty, ErrorNote, Field, P, Row, Screen, Section } from "@/components/ui";

export default function QuoteRequest() {
  const items = useCart();
  const sites = useQuery({ queryKey: ["sites"], queryFn: () => api.business.sites() });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get() });
  const [siteId, setSiteId] = useState<string | null>(null);
  const [voucherId, setVoucherId] = useState<string | null>(null);
  const [useCredit, setUseCredit] = useState(false);
  const [notes, setNotes] = useState("");
  const send = useMutation({
    mutationFn: () => api.quotes.request({ source: "catalogue", items: items.map((i) => ({ productId: i.productId, qty: i.qty })), siteId: siteId ?? undefined, voucherIds: voucherId ? [voucherId] : [], useReferralCredit: useCredit, notes: notes || undefined }),
    onSuccess: (r) => {
      cart.clear();
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
      router.replace(r.route === "auto" ? `/quotes/${r.id}` : "/quotes");
    },
  });
  if (!items.length) return <Screen><Empty title="Nothing to quote yet" body="Add products from the shop." action={<Button title="Go to the shop" onPress={() => router.push("/shop")} />} /></Screen>;
  return (
    <Screen>
      <Section title="Items">
        {items.map((i) => (
          <Card key={i.productId}>
            <Text style={{ fontWeight: "700" }}>{i.name}</Text>
            <Row>
              <Button title="−" kind="outline" onPress={() => cart.setQty(i.productId, i.qty - 1)} />
              <Text style={{ fontSize: 18, fontWeight: "800", minWidth: 40, textAlign: "center" }}>{i.qty}</Text>
              <Button title="+" kind="outline" onPress={() => cart.setQty(i.productId, i.qty + 1)} />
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
      {(rewards.data?.creditCents ?? 0) > 0 ? <Choice value={useCredit ? "y" : null} onChange={() => setUseCredit(!useCredit)} options={[{ value: "y", label: `Use referral credit ($${((rewards.data?.creditCents ?? 0) / 100).toFixed(0)}) — not on ink` }]} /> : null}
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      <ErrorNote error={send.error} />
      <Button title="Request quote" onPress={() => send.mutate()} loading={send.isPending} />
      <View><P muted small>Standard items for approved accounts arrive as a Xero quote within seconds. Everything else is checked and sent the same business day.</P></View>
      <Text style={{ color: C.muted, fontSize: 12 }}>Prices ex GST. GST shown at checkout.</Text>
    </Screen>
  );
}
