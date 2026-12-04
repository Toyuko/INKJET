import { Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { formatAud } from "@ijp/shared";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Card, Empty, Loading, P, Pill, Row, Screen } from "@/components/ui";

const COLOUR: Record<string, string> = { sent: C.green, viewed: C.green, accepted: C.dark, invoiced: C.dark, paid: C.greenDark, declined: C.muted, expired: C.muted, requested: C.amber, draft: C.amber };

export default function Quotes() {
  const q = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list() });
  if (q.isLoading) return <Loading />;
  if (!(q.data ?? []).length) return <Screen><Empty title="No quotes yet" body="Quotes you request appear here. Only people with price permission see this list." /></Screen>;
  return (
    <Screen>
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
