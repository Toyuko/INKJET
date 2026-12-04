/** Team requests — operators ask, managers approve (plan 08). */
import { Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Empty, Loading, P, Pill, Row, Screen } from "@/components/ui";

const LABEL: Record<string, string> = { ink: "Ink", printer_problem: "Printer problem", printer: "Another printer", machinery: "Machinery", spare_parts: "Spare parts", training_service: "Training / service", other: "Other" };

export default function Team() {
  const q = useQuery({ queryKey: ["team-requests"], queryFn: () => api.team.requests(), refetchInterval: 20_000 });
  return (
    <Screen>
      <Button title="New request" onPress={() => router.push("/team/new")} />
      {q.isLoading ? <Loading /> : null}
      {!q.isLoading && !(q.data ?? []).length ? <Empty title="No requests yet" body="Running low on ink, a printer playing up, or need a machine? Tell your manager here." /> : null}
      {(q.data ?? []).map((r) => (
        <Card key={r.id} onPress={() => router.push(`/team/${r.id}`)} accent={r.status === "open" ? C.amber : C.green}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={{ fontWeight: "800", flex: 1 }}>{r.title}</Text>
            <Pill label={r.status} colour={r.status === "open" ? C.amber : C.dark} />
          </Row>
          <P muted small>{LABEL[r.type]} · {r.requestedBy} · {new Date(r.createdAt).toLocaleDateString("en-AU")}{r.messageCount ? ` · ${r.messageCount} messages` : ""}</P>
        </Card>
      ))}
    </Screen>
  );
}
