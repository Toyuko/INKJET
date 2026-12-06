/** Support centre — plan 10: Care Guide pinned, error lookup, report a problem, downloads, NexLink and Xonnect, tickets. */
import { Linking, Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, P, Pill, Row, Screen, Section } from "@/components/ui";

const LINKS = [
  { title: "Error code lookup", body: "U2 codes (e.g. 0x40B2) and SPH status lights", to: "/support/error-lookup" },
  { title: "Report a cartridge or printer problem", body: "Photo of the serial label and Message 1 test print", to: "/support/report" },
  { title: "Downloads", body: "Manuals, brochures, troubleshooting, protocols, SDS", to: "/support/downloads" },
  { title: "Printer software", body: "NexLink (Android), Xonnect and Net Commander (Windows), firmware", to: "/support/software" },
  { title: "Watch how-to videos", body: "Our YouTube channel and support videos", to: "/watch" },
] as const;

export default function Support() {
  const session = authClient.useSession();
  const tickets = useQuery({ queryKey: ["tickets"], queryFn: () => api.support.list(), enabled: Boolean(session.data) });
  return (
    <Screen>
      <Card accent={C.green} onPress={() => router.push("/support/care-guide")}>
        <Pill label="START HERE" colour={C.green} />
        <Text style={{ fontWeight: "800", fontSize: 16 }}>Cartridge Handling and Care Guide</Text>
        <P muted small>Most cartridge problems are handling problems. This prevents them.</P>
      </Card>
      {LINKS.map((l) => (
        <Card key={l.to} onPress={() => router.push(l.to as never)}>
          <Text style={{ fontWeight: "700" }}>{l.title}</Text>
          <P muted small>{l.body}</P>
        </Card>
      ))}
      <Section title="Your support requests">
        {!session.data ? (
          <Card>
            <Text style={{ fontWeight: "700" }}>Sign in to track tickets</Text>
            <P muted small>Error lookup and the Care Guide work offline without an account.</P>
            <Button title="Sign in" kind="outline" onPress={() => router.push("/(auth)/sign-in")} />
          </Card>
        ) : null}
        {session.data && tickets.isLoading ? <P muted small>Loading tickets…</P> : null}
        {session.data && !tickets.isLoading && !(tickets.data ?? []).length ? (
          <Card>
            <Text style={{ fontWeight: "700" }}>No support requests yet</Text>
            <P muted small>Use Report a problem when you need help with a cartridge or printer. Include the serial label and Message 1 test print photos.</P>
            <Button title="Report a problem" onPress={() => router.push("/support/report")} />
          </Card>
        ) : null}
        {(tickets.data ?? []).slice(0, 10).map((t) => (
          <Card key={String(t.id)} onPress={() => router.push(`/support/ticket/${t.id}`)}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "700" }}>{String(t.ticketNo)}</Text>
              <Pill label={String(t.status).replace("_", " ")} colour={C.dark} />
            </Row>
            <Text numberOfLines={2} style={{ color: C.muted, fontSize: 13 }}>{String(t.description)}</Text>
          </Card>
        ))}
      </Section>
      <Row>
        <Button title={`Call ${CONTACT.supportPhone}`} kind="dark" onPress={() => Linking.openURL(`tel:${CONTACT.supportPhoneIntl}`)} />
      </Row>
      <Button title="Rate us on Google" kind="outline" onPress={() => Linking.openURL(CONTACT.googleReviewUrl)} />
    </Screen>
  );
}
