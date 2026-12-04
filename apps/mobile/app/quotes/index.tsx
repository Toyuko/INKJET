import { Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { formatAud } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Empty, ErrorNote, Loading, P, Pill, Row, Screen } from "@/components/ui";

const COLOUR: Record<string, string> = { sent: C.green, viewed: C.green, accepted: C.dark, invoiced: C.dark, paid: C.greenDark, declined: C.muted, expired: C.muted, requested: C.amber, draft: C.amber };

export default function Quotes() {
  const session = authClient.useSession();
  const q = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: Boolean(session.data) });
  if (!session.data) {
    return <Screen><Empty title="Sign in to see quotes" body="Quotes are priced and listed after the server checks your permissions." action={<Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} />} /></Screen>;
  }
  if (q.isLoading) return <Loading />;
  if (q.error) {
    return (
      <Screen>
        <ErrorNote error={q.error} />
        <Button title="Try again" kind="outline" onPress={() => q.refetch()} />
      </Screen>
    );
  }
  if (!(q.data ?? []).length) {
    return (
      <Screen>
        <Empty
          title="No quotes yet"
          body="Quotes you request appear here. Totals only show after the server prices them — never from the catalogue."
          action={<Button title="Browse the shop" onPress={() => router.push("/(tabs)/shop")} />}
        />
      </Screen>
    );
  }
  return (
    <Screen>
      <Button title="Request a new quote" kind="outline" onPress={() => router.push("/(tabs)/shop")} />
      {(q.data ?? []).map((x) => (
        <Card key={x.id} onPress={() => router.push(`/quotes/${x.id}`)}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "800" }}>{x.xeroNumber ?? x.requestNo}</Text>
            <Pill label={x.status === "requested" || x.status === "draft" ? "Being prepared" : x.status} colour={COLOUR[x.status] ?? C.dark} />
          </Row>
          <P small>{x.itemsLabel}</P>
          <Row style={{ justifyContent: "space-between" }}>
            <P muted small>{new Date(x.createdAt).toLocaleDateString("en-AU")}{x.expiresAt ? ` · valid to ${new Date(x.expiresAt).toLocaleDateString("en-AU")}` : ""}</P>
            {x.totalCents != null && !["requested", "draft"].includes(x.status) ? <Text style={{ fontWeight: "800" }}>{formatAud(x.totalCents)} inc GST</Text> : null}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
