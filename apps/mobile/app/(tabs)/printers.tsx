/** My Printers — plan 07.5. Every registered printer grouped by site and line, with Printer Console at the top. */
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { STATUS_LABEL, type ConsoleStatus } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, Card, Empty, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function Printers() {
  const session = authClient.useSession();
  const q = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: Boolean(session.data) });
  if (!session.data) return <Screen><Empty title="Sign in to see your printers" body="Register your ANSER printers: 7-year warranty on SPH and NexGen, and 12 months extra on older printers that are out of warranty." action={<Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} />} /></Screen>;

  const groups = new Map<string, NonNullable<typeof q.data>>();
  for (const p of q.data ?? []) {
    const k = [p.site, p.line].filter(Boolean).join(" · ") || "Unassigned";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }

  return (
    <Screen refreshing={q.isFetching} onRefresh={() => void q.refetch()}>
      <Card accent={C.green} onPress={() => router.push("/console")}>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>Printer Console</Text>
        <P muted small>Every printer by its Wi-Fi MAC — status, ink, Web Console, start and stop. Requires a custom native build on a device near the printer.</P>
      </Card>
      <Row>
        <View style={{ flex: 1 }}><Button title="Register a printer" onPress={() => router.push("/printers/register")} /></View>
        <View style={{ flex: 1 }}><Button title="Scan QR tag" kind="outline" onPress={() => router.push({ pathname: "/scan", params: { mode: "qr" } })} /></View>
      </Row>
      {q.isLoading ? <Loading /> : null}
      {!q.isLoading && !(q.data ?? []).length ? (
        <Empty
          title="No printers yet"
          body="Register without connecting to hardware: enter the serial, photograph the label, and submit for review."
          action={<Button title="Register a printer" onPress={() => router.push("/printers/register")} />}
        />
      ) : null}
      {[...groups.entries()].map(([g, list]) => (
        <Section key={g} title={g}>
          {list.map((p) => (
            <Card key={p.id} onPress={() => router.push(`/printers/${p.id}`)}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800" }}>{p.model}</Text>
                {p.consoleStatus ? <Pill label={STATUS_LABEL[p.consoleStatus as ConsoleStatus]} colour={C.status[p.consoleStatus]} /> : null}
              </Row>
              <P muted small>Serial {p.serial}{p.mac ? ` · Wi-Fi ${p.mac}` : ""}</P>
              <P small>{p.warrantyEndsOn ? `Warranty to ${new Date(p.warrantyEndsOn).toLocaleDateString("en-AU")}` : "Warranty: waiting for confirmation"}</P>
              {p.firmwareUpdate ? <Pill label={`Firmware ${p.firmwareUpdate} available`} colour={C.amber} /> : null}
            </Card>
          ))}
        </Section>
      ))}
      <View style={{ height: S.lg }} />
    </Screen>
  );
}
