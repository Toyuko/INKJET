/** Home — plan 07.1: hero loop, quick actions, rewards strip, deals, care guide card, latest videos, talk to us. */
import { Linking, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, Card, H1, P, Progress, Row, Screen, Section } from "@/components/ui";

const QUICK = [
  { label: "Reorder ink", to: "/printers" },
  { label: "Request a quote", to: "/shop" },
  { label: "Register a printer", to: "/printers/register" },
  { label: "Printer Console", to: "/console" },
  { label: "Get help", to: "/support" },
  { label: "Upload a video", to: "/video-upload" },
] as const;

export default function Home() {
  const session = authClient.useSession();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get(), enabled: Boolean(session.data) });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: Boolean(me.data?.business?.approved) });
  const watch = useQuery({ queryKey: ["watch"], queryFn: () => api.watch() });
  const careDue = me.data?.member && !me.data.member.careGuideAckAt;

  return (
    <Screen padded={false}>
      <View style={{ backgroundColor: C.dark, padding: S.xl, gap: S.sm }}>
        <Text style={{ color: C.green, fontWeight: "800", letterSpacing: 2, fontSize: 12 }}>MORE THAN INK.</Text>
        <H1 light>{me.data?.business ? `G'day, ${me.data.user.name.split(" ")[0]}` : "ANSER coding and packaging machines"}</H1>
        <Text style={{ color: "#bbb" }}>{me.data?.business?.name ?? "Supplied, installed and supported from Lane Cove West, Sydney."}</Text>
        {!session.data ? (
          <Row style={{ marginTop: S.md }}>
            <View style={{ flex: 1 }}><Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} /></View>
            <View style={{ flex: 1 }}><Button title="Request access" kind="outline" onPress={() => router.push("/(auth)/sign-up")} /></View>
          </Row>
        ) : me.data?.business && !me.data.business.approved ? (
          <Text style={{ color: C.green, marginTop: S.sm }}>Your account is waiting for approval. You can request quotes, trials and sample prints now.</Text>
        ) : null}
      </View>

      <View style={{ padding: S.lg, gap: S.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: S.sm }}>
          {QUICK.map((q) => (
            <Pressable key={q.label} onPress={() => router.push(q.to as never)} style={{ width: "31.5%", backgroundColor: "#fff", borderRadius: 10, padding: S.md, minHeight: 72, justifyContent: "center", borderWidth: 1, borderColor: C.border }}>
              <Text style={{ fontWeight: "700", fontSize: 13, color: C.text }}>{q.label}</Text>
            </Pressable>
          ))}
        </View>

        {careDue ? (
          <Card accent={C.green} onPress={() => router.push("/support/care-guide")}>
            <Text style={{ fontWeight: "800" }}>Read the Cartridge Care Guide</Text>
            <P muted small>Two minutes. Saves cartridges. Tap "I've read it" at the end.</P>
          </Card>
        ) : null}

        {rewards.data ? (
          <Card onPress={() => router.push("/rewards")}>
            <Text style={{ fontWeight: "800" }}>Cartridge loyalty</Text>
            <Progress value={rewards.data.loyalty.into} max={rewards.data.loyalty.threshold} label={rewards.data.loyalty.label} />
            {rewards.data.vouchers.length ? <P small>{rewards.data.vouchers.length} voucher{rewards.data.vouchers.length > 1 ? "s" : ""} ready to use</P> : null}
          </Card>
        ) : null}

        <Section title="Latest videos">
          {(watch.data?.youtube[0]?.videos ?? []).slice(0, 4).map((v) => (
            <Card key={v.id} onPress={() => router.push({ pathname: "/watch", params: { v: v.id } })} style={{ flexDirection: "row", gap: S.md, alignItems: "center" }}>
              <Image source={{ uri: v.thumb }} style={{ width: 96, height: 54, borderRadius: 6 }} contentFit="cover" />
              <Text style={{ flex: 1, fontWeight: "600" }} numberOfLines={2}>{v.title}</Text>
            </Card>
          ))}
          <Button title="Watch more" kind="outline" onPress={() => router.push("/watch")} />
        </Section>

        <Section title="Talk to us">
          <Row>
            <View style={{ flex: 1 }}><Button title="Call" kind="dark" onPress={() => Linking.openURL(`tel:${CONTACT.supportPhoneIntl}`)} /></View>
            <View style={{ flex: 1 }}><Button title="WhatsApp" onPress={() => Linking.openURL(CONTACT.whatsapp)} /></View>
            <View style={{ flex: 1 }}><Button title="Email" kind="outline" onPress={() => Linking.openURL(`mailto:${CONTACT.salesEmail}`)} /></View>
          </Row>
          <P muted small>Support any time: {CONTACT.supportPhone}</P>
        </Section>
      </View>
    </Screen>
  );
}
