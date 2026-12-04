/** Cartridge Care Guide as native screens (works offline at the line) + "I've read it". */
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { CARE_GUIDE as G } from "@/content/careGuide";
import { api, queryClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, Card, H1, P, Pill, Row, Screen, Section } from "@/components/ui";

const List = ({ items }: { items: readonly string[] }) => (
  <View style={{ gap: 6 }}>
    {items.map((t, i) => (
      <Row key={i} style={{ alignItems: "flex-start" }}>
        <Text style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.green, color: "#fff", textAlign: "center", fontWeight: "800", lineHeight: 22 }}>{i + 1}</Text>
        <Text style={{ flex: 1, fontSize: 15 }}>{t}</Text>
      </Row>
    ))}
  </View>
);

export default function CareGuide() {
  const ack = useMutation({ mutationFn: () => api.me.ackCareGuide(), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["me"] }); router.back(); } });
  return (
    <Screen>
      <H1>{G.title}</H1>
      <P muted small>{G.revision} · {G.appliesTo}</P>
      <Card accent={C.dark}>
        <Text style={{ fontWeight: "800" }}>EARTH THE PRINTER</Text>
        <P>{G.earth}</P>
      </Card>
      <Section title="The 4 golden rules">
        {G.goldenRules.map((r, i) => (
          <Card key={r.title} accent={C.green}>
            <Text style={{ fontWeight: "800", fontSize: 16 }}>{i + 1}. {r.title}</Text>
            <P>{r.body}</P>
          </Card>
        ))}
      </Section>
      <Section title="Start of shift"><Card><List items={G.shift.start} /></Card></Section>
      <Section title="During production"><Card><List items={G.shift.during} /></Card></Section>
      <Section title="End of shift"><Card><List items={G.shift.end} /></Card></Section>
      <Section title="Print test and nozzle settings">
        {G.printTest.map((t) => (
          <Card key={t.title}><Text style={{ fontWeight: "800" }}>{t.title}</Text><P>{t.body}</P></Card>
        ))}
      </Section>
      <Section title="Print fault guide">
        {G.faults.map((f) => (
          <Card key={f.name} accent={f.covered ? C.green : C.alarm}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={{ fontWeight: "800" }}>{f.name}</Text>
              {!f.covered ? <Pill label="NOT COVERED" colour={C.alarm} /> : null}
            </Row>
            <P muted small>{f.see}</P>
            <P>{f.fix}</P>
          </Card>
        ))}
      </Section>
      <Section title="Cleaning — ANSER wiper cloths only">
        <Card accent={C.alarm}><Text style={{ fontWeight: "800" }}>NO ALCOHOL. EVER.</Text><P>{G.noAlcohol}</P></Card>
        <Card><List items={G.cleaning} /></Card>
      </Section>
      <Section title="What voids the warranty">
        <Card>{G.voids.map((v) => <P key={v}>✕ {v}</P>)}<P muted small>{G.warrantyLine}</P></Card>
      </Section>
      <Section title="Cartridge problems and returns"><Card><List items={G.returns} /><P muted small>{G.contactLine}</P></Card></Section>
      <Row style={{ gap: S.sm }}>
        <View style={{ flex: 1 }}><Button title="Error code lookup" kind="outline" onPress={() => router.push("/support/error-lookup")} /></View>
        <View style={{ flex: 1 }}><Button title="Report a problem" kind="outline" onPress={() => router.push("/support/report")} /></View>
      </Row>
      <Button title="I've read it" onPress={() => ack.mutate()} loading={ack.isPending} />
    </Screen>
  );
}
