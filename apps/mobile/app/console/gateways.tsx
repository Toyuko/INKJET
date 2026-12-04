/** Site Gateways (set up from the desktop app) and which printers each one watches. */
import { Text } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Card, Choice, Empty, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function Gateways() {
  const q = useQuery({ queryKey: ["console"], queryFn: () => api.console.list() });
  const watch = useMutation({
    mutationFn: ({ gatewayId, ids }: { gatewayId: string; ids: string[] }) => api.gateways.update(gatewayId, { watchPrinterIds: ids }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["console"] }),
  });
  const gws = q.data?.gateways ?? [];
  if (!gws.length)
    return (
      <Screen>
        <Empty title="No Site Gateway yet" body="Install the INKJETPRINT desktop app on a PC that stays on at the site and choose 'Use this PC as a Site Gateway'. It checks your printers and reports their status, so you can check them from anywhere." />
        <P muted small>Best set-up: a PC wired to your network by Ethernet, with Wi-Fi free to visit each printer's own Wi-Fi.</P>
      </Screen>
    );
  return (
    <Screen>
      {gws.map((g) => {
        const watched = (q.data?.printers ?? []).filter((p) => p.gatewayId === g.id).map((p) => p.id);
        return (
          <Section key={g.id} title={g.name}>
            <Card>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "700" }}>{g.pcName ?? "Site PC"}</Text>
                <Pill label={g.online ? "Online" : "Offline"} colour={g.online ? C.green : C.amber} />
              </Row>
              <P muted small>Last report {g.lastSeenAt ? new Date(g.lastSeenAt).toLocaleString("en-AU") : "never"} · app {g.appVersion ?? "—"}</P>
              {q.data?.canManage ? (
                <>
                  <P small>Printers this gateway checks:</P>
                  {(q.data?.printers ?? []).map((p) => (
                    <Choice
                      key={p.id}
                      value={watched.includes(p.id) ? p.id : null}
                      options={[{ value: p.id, label: `${watched.includes(p.id) ? "✓ " : ""}${p.name}` }]}
                      onChange={() => watch.mutate({ gatewayId: g.id, ids: watched.includes(p.id) ? watched.filter((x) => x !== p.id) : [...watched, p.id] })}
                    />
                  ))}
                </>
              ) : null}
            </Card>
          </Section>
        );
      })}
    </Screen>
  );
}
