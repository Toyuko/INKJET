/** Home — branded hero, quick actions, printers/quotes summaries, care guide, videos, contact. */
import { Linking, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { BRAND, CONTACT } from "@ijp/shared";
import { api, authClient } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { C, S } from "@/lib/theme";
import { Banner, Button, Card, H1, P, Progress, Row, Screen, Section, Skeleton } from "@/components/ui";

const QUICK = [
  { label: "Reorder ink", to: "/printers", hint: "Your printers" },
  { label: "Request a quote", to: "/shop", hint: "Browse catalogue" },
  { label: "Register a printer", to: "/printers/register", hint: "Serial + photo" },
  { label: "Get help", to: "/support", hint: "Care & tickets" },
  { label: "Upload a video", to: "/video-upload", hint: "Earn a reward" },
  { label: "Quote cart", to: "/quote/request", hint: "Review items" },
] as const;

export default function Home() {
  const session = authClient.useSession();
  const cartItems = useCart();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get(), enabled: Boolean(session.data) });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: Boolean(me.data?.business?.approved) });
  const printers = useQuery({ queryKey: ["printers"], queryFn: () => api.printers.list(), enabled: Boolean(session.data) });
  const quotes = useQuery({ queryKey: ["quotes"], queryFn: () => api.quotes.list(), enabled: Boolean(session.data) });
  const watch = useQuery({ queryKey: ["watch"], queryFn: () => api.watch() });
  const careDue = me.data?.member && !me.data.member.careGuideAckAt;
  const approved = Boolean(me.data?.business?.approved);
  const pendingApproval = Boolean(me.data?.business && !me.data.business.approved);
  const cartCount = cartItems.reduce((n, i) => n + i.qty, 0);

  return (
    <Screen
      padded={false}
      refreshing={me.isFetching || watch.isFetching}
      onRefresh={() => {
        void me.refetch();
        void watch.refetch();
        void printers.refetch();
        void quotes.refetch();
        if (approved) void rewards.refetch();
      }}
    >
      <View style={{ backgroundColor: C.dark, paddingHorizontal: S.xl, paddingTop: S.lg, paddingBottom: S.xl, gap: S.sm }}>
        <Image source={require("../../assets/logo-dark.png")} style={{ width: 168, height: 56 }} contentFit="contain" />
        <Text style={{ color: C.green, fontWeight: "800", letterSpacing: 2, fontSize: 12 }}>{BRAND.tagline.toUpperCase()}</Text>
        <H1 light>{me.data?.business ? `G'day, ${me.data.user.name.split(" ")[0]}` : "ANSER coding and packaging machines"}</H1>
        <Text style={{ color: "#bbb", lineHeight: 20 }}>
          {me.data?.business?.name ?? "Supplied, installed and supported from Lane Cove West, Sydney."}
        </Text>
        {!session.data ? (
          <Row style={{ marginTop: S.md }}>
            <View style={{ flex: 1 }}><Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} /></View>
            <View style={{ flex: 1 }}><Button title="Request access" kind="outline" onPress={() => router.push("/(auth)/sign-up")} /></View>
          </Row>
        ) : null}
      </View>

      <View style={{ padding: S.lg, gap: S.md }}>
        {pendingApproval ? (
          <Banner
            tone="warn"
            title="Account awaiting approval"
            body="You can browse the catalogue and submit quote, trial and sample-print requests. Customer pricing unlocks after INKJETPRINT approves your business."
            action={<Button title="View account" kind="outline" onPress={() => router.push("/(tabs)/account")} />}
          />
        ) : null}

        {careDue ? (
          <Banner
            tone="info"
            title="Read the Cartridge Care Guide"
            body="Two minutes. Saves cartridges. Tap I've read it at the end."
            action={<Button title="Open Care Guide" onPress={() => router.push("/support/care-guide")} />}
          />
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: S.sm }}>
          {QUICK.map((q) => (
            <Pressable
              key={q.label}
              accessibilityRole="button"
              onPress={() => router.push(q.to as never)}
              style={({ pressed }) => ({
                width: "31.5%",
                backgroundColor: "#fff",
                borderRadius: 10,
                padding: S.md,
                minHeight: 84,
                justifyContent: "center",
                borderWidth: 1,
                borderColor: C.border,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text style={{ fontWeight: "700", fontSize: 13, color: C.text }}>{q.label}</Text>
              <Text style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>
                {q.label === "Quote cart" && cartCount ? `${cartCount} item${cartCount === 1 ? "" : "s"}` : q.hint}
              </Text>
            </Pressable>
          ))}
        </View>

        {session.data ? (
          <Section title="My printers" action={<Button title="All" kind="ghost" onPress={() => router.push("/(tabs)/printers")} />}>
            {printers.isLoading ? <Skeleton height={64} /> : null}
            {!printers.isLoading && !(printers.data ?? []).length ? (
              <Card>
                <Text style={{ fontWeight: "700" }}>No printers registered yet</Text>
                <P muted small>Register by serial number and label photo — no hardware connection required.</P>
                <Button title="Register a printer" onPress={() => router.push("/printers/register")} />
              </Card>
            ) : null}
            {(printers.data ?? []).slice(0, 3).map((p) => (
              <Card key={p.id} onPress={() => router.push(`/printers/${p.id}`)}>
                <Text style={{ fontWeight: "800" }}>{p.model}</Text>
                <P muted small>
                  Serial {p.serial}
                  {p.warrantyEndsOn ? ` · Warranty to ${new Date(p.warrantyEndsOn).toLocaleDateString("en-AU")}` : " · Warranty pending confirmation"}
                </P>
              </Card>
            ))}
          </Section>
        ) : null}

        {session.data ? (
          <Section title="Recent quotes" action={<Button title="All" kind="ghost" onPress={() => router.push("/quotes")} />}>
            {quotes.isLoading ? <Skeleton height={64} /> : null}
            {!quotes.isLoading && !(quotes.data ?? []).length ? (
              <Card>
                <Text style={{ fontWeight: "700" }}>No quote requests yet</Text>
                <P muted small>Browse the shop, add products to your cart, then submit a request.</P>
                <Button title="Open shop" kind="outline" onPress={() => router.push("/(tabs)/shop")} />
              </Card>
            ) : null}
            {(quotes.data ?? []).slice(0, 3).map((q) => (
              <Card key={q.id} onPress={() => router.push(`/quotes/${q.id}`)}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Text style={{ fontWeight: "700" }}>{q.xeroNumber ?? q.requestNo}</Text>
                  <Text style={{ color: C.muted, fontSize: 12 }}>{String(q.status).replace(/_/g, " ")}</Text>
                </Row>
                <P muted small>
                  {new Date(q.createdAt).toLocaleDateString("en-AU")}
                  {q.totalCents != null && !["requested", "draft"].includes(q.status)
                    ? ` · ${Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(q.totalCents / 100)}`
                    : ""}
                </P>
              </Card>
            ))}
          </Section>
        ) : null}

        {rewards.data ? (
          <Card onPress={() => router.push("/rewards")}>
            <Text style={{ fontWeight: "800" }}>Cartridge loyalty</Text>
            <Progress value={rewards.data.loyalty.into} max={rewards.data.loyalty.threshold} label={rewards.data.loyalty.label} />
            {rewards.data.vouchers.length ? <P small>{rewards.data.vouchers.length} voucher{rewards.data.vouchers.length > 1 ? "s" : ""} ready to use</P> : null}
          </Card>
        ) : null}

        <Section title="Latest videos" action={<Button title="Watch" kind="ghost" onPress={() => router.push("/watch")} />}>
          {watch.isLoading ? (
            <>
              <Skeleton height={70} />
              <Skeleton height={70} />
            </>
          ) : null}
          {!watch.isLoading && !(watch.data?.youtube[0]?.videos ?? []).length ? (
            <Card>
              <P muted small>Videos appear when the YouTube feed is available from the API.</P>
            </Card>
          ) : null}
          {(watch.data?.youtube[0]?.videos ?? []).slice(0, 4).map((v) => (
            <Card key={v.id} onPress={() => router.push({ pathname: "/watch", params: { v: v.id } })} style={{ flexDirection: "row", gap: S.md, alignItems: "center" }}>
              <Image source={{ uri: v.thumb }} style={{ width: 96, height: 54, borderRadius: 6 }} contentFit="cover" />
              <Text style={{ flex: 1, fontWeight: "600" }} numberOfLines={2}>{v.title}</Text>
            </Card>
          ))}
        </Section>

        <Section title="Talk to us">
          <Card>
            <P small>Support and sales: {CONTACT.supportPhone}</P>
            <P muted small>{CONTACT.salesEmail}</P>
            <P muted small>{BRAND.address}</P>
          </Card>
          <Row>
            <View style={{ flex: 1 }}><Button title="Call" kind="dark" onPress={() => Linking.openURL(`tel:${CONTACT.supportPhoneIntl}`)} /></View>
            <View style={{ flex: 1 }}><Button title="WhatsApp" onPress={() => Linking.openURL(CONTACT.whatsapp)} /></View>
            <View style={{ flex: 1 }}><Button title="Email" kind="outline" onPress={() => Linking.openURL(`mailto:${CONTACT.salesEmail}`)} /></View>
          </Row>
        </Section>
      </View>
    </Screen>
  );
}
