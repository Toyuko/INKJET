/** Printer page — plan 07.5: warranty, network details, console, two-tap reorder, running low, report, care guide, history. */
import { Alert, Linking, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Loading, P, PriceTag, Row, Screen, Section } from "@/components/ui";

export default function PrinterPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ["printer", id], queryFn: () => api.printers.get(id) });
  const d = q.data as undefined | {
    model: string; serial: string; edcCode: string | null; family: string | null; installDate: string | null; qrCode: string | null; firmwareRead: string | null;
    warranty: { status: string; kind: string; years: number; months: number; endDate: string | null; extensionAvailable: boolean; certificateUrl: string | null } | null;
    reorderOptions: { id: string; name: string }[];
    console: { id: string; mac: string; status: string; lastCheckedAt: string | null } | null;
    tickets: { id: string; ticketNo: string; status: string }[];
  };
  const prices = useQuery({ queryKey: ["reorder-prices", id], queryFn: () => api.prices.get((d?.reorderOptions ?? []).map((r) => r.id)), enabled: Boolean(d?.reorderOptions.length) });
  const reorder = useMutation({
    mutationFn: (productId: string) => api.quotes.request({ source: "reorder", items: [{ productId, qty: 1 }] }),
    onSuccess: (r) => (r.route === "auto" ? router.push(`/quotes/${r.id}`) : Alert.alert("Request sent", "We'll send your quote today.")),
  });
  const runningLow = useMutation({
    mutationFn: () => api.team.create({ type: "ink", title: `Running low — ${d!.model} ${d!.serial}`, equipmentId: id }),
    onSuccess: () => Alert.alert("Sent", "Your manager has been notified."),
  });
  if (!d) return <Loading />;

  return (
    <Screen>
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 18 }}>{d.model}</Text>
        <P muted small>Serial {d.serial}{d.edcCode ? ` · EDC ${d.edcCode}` : ""}{d.firmwareRead ? ` · FW ${d.firmwareRead}` : ""}</P>
        {d.warranty ? (
          <>
            <P>
              {d.warranty.status === "approved" && d.warranty.endDate
                ? `Warranty to ${new Date(d.warranty.endDate).toLocaleDateString("en-AU")} (${d.warranty.kind === "app_extension" ? "12-month app registration extension" : `${d.warranty.years} years`})`
                : d.warranty.status === "declined"
                  ? "Warranty registration not approved — call us on 0402 028 140"
                  : d.warranty.kind === "app_extension"
                    ? "We're checking your serial and test print for the 12-month extension"
                    : "Warranty registration being checked"}
            </P>
            {d.warranty.certificateUrl ? <Button title="Warranty certificate (PDF)" kind="outline" onPress={() => Linking.openURL(d.warranty!.certificateUrl!)} /> : null}
          </>
        ) : null}
      </Card>

      <Section title="Printer Console">
        {d.console ? (
          <Card accent={C.status[d.console.status]} onPress={() => router.push(`/console/${d.console!.id}`)}>
            <Text style={{ fontWeight: "700" }}>Wi-Fi MAC {d.console.mac}</Text>
            <P muted small>Tap to connect, open the Web Console or check status.</P>
          </Card>
        ) : (
          <Button title="Add to Printer Console" kind="outline" onPress={() => router.push("/console/add")} />
        )}
      </Section>

      <Section title="Reorder in two taps">
        {d.reorderOptions.map((o) => (
          <Card key={o.id}>
            <Text style={{ fontWeight: "700" }}>{o.name}</Text>
            <PriceTag view={prices.data?.find((p) => p.productId === o.id)?.view} />
            <Button title="Reorder" onPress={() => reorder.mutate(o.id)} loading={reorder.isPending} />
          </Card>
        ))}
        <Button title="Running low — tell my manager" kind="dark" onPress={() => runningLow.mutate()} loading={runningLow.isPending} />
      </Section>

      <Section title="Help">
        <Row>
          <Button title="Report a problem" kind="outline" onPress={() => router.push({ pathname: "/support/report", params: { equipmentId: id } })} />
          <Button title="Care Guide" kind="outline" onPress={() => router.push("/support/care-guide")} />
        </Row>
        <Button title="Add the machine it's fitted to" kind="outline" onPress={() => router.push({ pathname: "/line-machine", params: { printerId: id } })} />
        <Button title="Upload a video of it running" kind="ghost" onPress={() => router.push({ pathname: "/video-upload", params: { equipmentId: id } })} />
        {d.tickets.map((t) => <Card key={t.id} onPress={() => router.push(`/support/ticket/${t.id}`)}><P small>{t.ticketNo} · {t.status}</P></Card>)}
      </Section>
    </Screen>
  );
}
