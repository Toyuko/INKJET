/** Agent portal — share link in under a minute, register a lead, request for a lead, library, commission (plan 14). */
import { Share, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { formatAud } from "@ijp/shared";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function Agent() {
  const d = useQuery({ queryKey: ["agent-dash"], queryFn: () => api.agents.dashboard() });
  const leads = useQuery({ queryKey: ["agent-leads"], queryFn: () => api.agents.leads() });
  if (!d.data) return <Loading />;
  const dash = d.data as { link: { url: string; clicks: number; signups: number } | null; commission: { status: string; total: number }[]; activeTrials: number; news: { id: string; title: string; body: string }[] };
  const sum = (s: string) => dash.commission.find((c) => c.status === s)?.total ?? 0;
  return (
    <Screen>
      {dash.link ? (
        <Card accent={C.green}>
          <Text style={{ fontWeight: "800" }}>Your link</Text>
          <P small>{dash.link.url}</P>
          <P muted small>{dash.link.clicks} opens · {dash.link.signups} sign-ups</P>
          <Button title="Share my link" onPress={() => Share.share({ message: `INKJETPRINT — ANSER coding and packaging machines: ${dash.link!.url}` })} />
        </Card>
      ) : null}
      <Row>
        <View style={{ flex: 1 }}><Button title="Register a lead" kind="dark" onPress={() => router.push("/agent/lead")} /></View>
        <View style={{ flex: 1 }}><Button title="Agent library" kind="outline" onPress={() => router.push("/support/downloads")} /></View>
      </Row>
      <Button title="Website kit — put INKJETPRINT products on your site" kind="outline" onPress={() => router.push("/agent/website-kit")} />
      <Section title="Commission (30% on printers and machines, none on consumables)">
        <Row style={{ justifyContent: "space-between" }}>
          <Card style={{ flex: 1 }}><P muted small>Pending</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("pending"))}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Payable</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("payable") + sum("approved"))}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Paid</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("paid"))}</Text></Card>
        </Row>
      </Section>
      <Section title="Leads">
        {((leads.data ?? []) as { id: string; businessName: string; status: string; protectedUntil: string | null }[]).map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "700" }}>{l.businessName}</Text>
              <Pill label={l.status} colour={l.status === "accepted" ? C.green : l.status === "conflict" ? C.alarm : C.dark} />
            </Row>
            {l.protectedUntil ? <P muted small>Protected to {new Date(l.protectedUntil).toLocaleDateString("en-AU")}</P> : null}
          </Card>
        ))}
      </Section>
      <Section title="News from INKJETPRINT">
        {dash.news.map((n) => <Card key={n.id}><Text style={{ fontWeight: "700" }}>{n.title}</Text><P small>{n.body}</P></Card>)}
      </Section>
      <P muted small>Where you act for a customer, tell them you receive a commission from INKJETPRINT.</P>
    </Screen>
  );
}
