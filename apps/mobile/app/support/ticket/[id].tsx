/** One support request: status, return instructions once approved, and the chat thread with INKJETPRINT. */
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Card, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";
import { Chat } from "@/components/Chat";
import { Text } from "react-native";

export default function Ticket() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ["ticket", id], queryFn: () => api.support.get(id) });
  if (!q.data) return <Loading />;
  const t = q.data as { ticketNo: string; status: string; description: string; returnInstructions: string[] | null; problemType: string };
  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ fontWeight: "800", fontSize: 18 }}>{t.ticketNo}</Text>
          <Pill label={t.status.replace("_", " ")} colour={C.dark} />
        </Row>
        <P>{t.description}</P>
      </Card>
      {t.returnInstructions ? (
        <Section title="Return approved">
          <Card accent={C.green}>{t.returnInstructions.map((s) => <P key={s}>• {s}</P>)}</Card>
        </Section>
      ) : null}
      <Section title="Messages">
        <Chat type="ticket" id={id} />
      </Section>
    </Screen>
  );
}
