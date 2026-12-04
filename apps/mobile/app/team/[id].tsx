/** A team request: status, the manager's decision buttons and the private team chat. */
import { Alert, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Chat } from "@/components/Chat";
import { Button, Card, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function TeamRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  const q = useQuery({ queryKey: ["team-request", id], queryFn: () => api.team.request(id) });
  const decide = useMutation({
    mutationFn: (action: "order" | "quote" | "support" | "decline") => api.team.decide(id, { action }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["team-request", id] });
      void queryClient.invalidateQueries({ queryKey: ["team-requests"] });
    },
    onError: (e) => Alert.alert("Couldn't do that", (e as Error).message),
  });
  if (!q.data) return <Loading />;
  const r = q.data as { title: string; type: string; status: string; description: string | null; qty: number | null };
  const canDecide = me.data?.member?.role === "owner" || me.data?.member?.settings.canApproveRequests;
  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ fontWeight: "800", fontSize: 17, flex: 1 }}>{r.title}</Text>
          <Pill label={r.status} colour={r.status === "open" ? C.amber : C.dark} />
        </Row>
        {r.description ? <P>{r.description}</P> : null}
        {r.qty ? <P small>Quantity {r.qty}</P> : null}
      </Card>
      {canDecide && r.status === "open" ? (
        <Section title="Decide">
          <Row>
            <View style={{ flex: 1 }}><Button title={r.type === "ink" ? "Approve and order" : "Request a quote"} onPress={() => decide.mutate(r.type === "ink" ? "order" : "quote")} loading={decide.isPending} /></View>
            {r.type === "printer_problem" ? <View style={{ flex: 1 }}><Button title="Send to INKJETPRINT" kind="dark" onPress={() => decide.mutate("support")} /></View> : null}
          </Row>
          <Button title="Decline" kind="ghost" onPress={() => decide.mutate("decline")} />
        </Section>
      ) : null}
      <Section title="Team chat (private to your business)">
        <Chat type="team_request" id={id} />
      </Section>
    </Screen>
  );
}
