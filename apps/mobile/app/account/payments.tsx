/** Saved cards and BECS via Stripe's native Payment Sheet (setup mode). Card numbers never touch our servers. */
import { Alert, Text } from "react-native";
import Constants from "expo-constants";
import { StripeProvider, useStripe } from "@stripe/stripe-react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { Button, Card, P, Screen } from "@/components/ui";

function Inner() {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const list = useQuery({ queryKey: ["payment-methods"], queryFn: () => api.payments.list() });
  const add = useMutation({
    mutationFn: async (kind: "card" | "au_becs_debit") => {
      const s = await api.payments.setupIntent(kind);
      const init = await initPaymentSheet({ merchantDisplayName: "INKJETPRINT", customerId: s.customerId, customerEphemeralKeySecret: s.ephemeralKey, setupIntentClientSecret: s.setupIntentClientSecret, allowsDelayedPaymentMethods: kind === "au_becs_debit" });
      if (init.error) throw new Error(init.error.message);
      const res = await presentPaymentSheet();
      if (res.error) throw new Error(res.error.message);
      // The API records the saved method from Stripe's setup_intent.succeeded webhook (brand, last 4, expiry only).
      await new Promise((r) => setTimeout(r, 1500));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["payment-methods"] }),
    onError: (e) => Alert.alert("Card", (e as Error).message),
  });
  return (
    <Screen>
      {(list.data ?? []).map((m) => (
        <Card key={m.id}>
          <Text style={{ fontWeight: "700" }}>{m.brand ?? m.type} •••• {m.last4}</Text>
          {m.expMonth ? <P muted small>Expires {m.expMonth}/{m.expYear}</P> : null}
          <Button title="Remove" kind="ghost" onPress={async () => { await api.payments.remove(m.id); void list.refetch(); }} />
        </Card>
      ))}
      <Button title="Add a card" onPress={() => add.mutate("card")} loading={add.isPending} />
      <Button title="Set up BECS direct debit" kind="outline" onPress={() => add.mutate("au_becs_debit")} />
      <P muted small>No surcharge on eftpos, Mastercard or Visa. Stripe holds your card — we keep only the brand, last 4 digits and expiry.</P>
    </Screen>
  );
}

export default function Payments() {
  return (
    <StripeProvider publishableKey={(Constants.expoConfig?.extra?.stripePublishableKey as string) ?? ""} merchantIdentifier="merchant.au.com.inkjetprint">
      <Inner />
    </StripeProvider>
  );
}
