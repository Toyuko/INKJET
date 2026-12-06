/** Account — plan 07.7: business, sites, team, payments, referral, notifications, share printer status (v3), delete account. */
import { Alert, Linking, Share, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CONTACT } from "@ijp/shared";
import { api, authClient, queryClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, Card, Empty, P, Row, Screen, Section } from "@/components/ui";

export default function Account() {
  const session = authClient.useSession();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get(), enabled: Boolean(session.data) });
  const rewards = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get(), enabled: Boolean(me.data?.business?.approved) });
  const mail = useQuery({ queryKey: ["mailing-list"], queryFn: () => api.mailingList.get(), enabled: Boolean(session.data) });
  const setMail = useMutation({ mutationFn: (v: boolean) => api.mailingList.set(v, "app"), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mailing-list"] }) });
  const settings = useMutation({ mutationFn: (b: { sharesPrinterStatus?: boolean; autoRunningLow?: boolean }) => api.business.settings(b), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }) });

  if (!session.data) return <Screen><Empty title="Sign in" body="Approved customers see their prices, printers, rewards and team." action={<Button title="Sign in" onPress={() => router.push("/(auth)/sign-in")} />} /></Screen>;
  const m = me.data;
  const isOwner = m?.member?.role === "owner";
  const isAgentRole = m?.member?.role === "agent" || m?.member?.role === "distributor";
  // business.type survives awaiting_approval (member.role becomes awaiting_approval until approved).
  const isAgentBusiness = m?.business?.type === "agent" || m?.business?.type === "distributor";
  const showAgentPortal = isAgentRole || isAgentBusiness;

  return (
    <Screen>
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 18 }}>{m?.user.name}</Text>
        <P muted small>{m?.user.email}</P>
        <P small>{m?.business?.name ?? "No business yet"} · {m?.member?.role ?? "—"}</P>
      </Card>

      {m?.user && !m.user.emailVerified ? (
        <Card accent={C.amber}>
          <Text style={{ fontWeight: "700" }}>Verify your email</Text>
          <P muted small>Business registration and quotes stay locked until you confirm your email.</P>
          <Button title="Verify email" onPress={() => router.push({ pathname: "/(auth)/verify-email", params: { email: m.user.email } })} />
        </Card>
      ) : null}

      {m?.user?.emailVerified && !m.business ? (
        <Card accent={C.green}>
          <Text style={{ fontWeight: "700" }}>Add your business</Text>
          <P muted small>Enter your ABN so we can approve your account.</P>
          <Button title="Add business" onPress={() => router.push("/account/add-business")} />
        </Card>
      ) : null}

      {m?.business && !m.business.approved ? (
        <Card accent={C.amber}>
          <Text style={{ fontWeight: "700" }}>Account awaiting approval</Text>
          <P muted small>
            {m.business.name} is registered. INKJETPRINT reviews new businesses before unlocking customer pricing. You can still browse the catalogue and submit quote, trial and sample-print requests.
          </P>
          <P muted small>Need a faster review? Call {CONTACT.supportPhone} or email {CONTACT.salesEmail}.</P>
        </Card>
      ) : null}

      {m?.member ? (
        <Card>
          <Text style={{ fontWeight: "700" }}>Your permissions</Text>
          <P muted small>Role: {m.member.role}</P>
          <P muted small>
            Prices: {m.member.settings.pricePermission || m.member.role === "owner" ? "Allowed when the server permits" : "Request pricing from your manager."}
          </P>
          <P muted small>Pay: {m.member.settings.canPay || m.member.role === "owner" ? "Can pay within account limits" : "Purchases require an authorised team member"}</P>
        </Card>
      ) : null}

      {showAgentPortal ? (
        <>
          <Button title="Agent portal" onPress={() => router.push("/agent")} />
          {!m?.business?.approved ? <Button title="Finish agent application" kind="outline" onPress={() => router.push("/agent/apply")} /> : null}
        </>
      ) : null}
      <Section title="Business">
        <Card onPress={() => router.push("/quotes")}><Text style={{ fontWeight: "700" }}>Quotes and orders</Text></Card>
        <Card onPress={() => router.push("/team")}><Text style={{ fontWeight: "700" }}>Team requests and chat</Text></Card>
        <Card onPress={() => router.push("/rewards")}><Text style={{ fontWeight: "700" }}>Rewards and vouchers</Text></Card>
        {isOwner ? <Card onPress={() => router.push("/account/team-members")}><Text style={{ fontWeight: "700" }}>People and permissions</Text><P muted small>Prices, pay limits, approve requests, Control printers</P></Card> : null}
        {isOwner || m?.member?.settings.canPay ? <Card onPress={() => router.push("/account/payments")}><Text style={{ fontWeight: "700" }}>Saved cards and BECS</Text></Card> : null}
      </Section>

      {isOwner ? (
        <Section title="Printer Console">
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ flex: 1, paddingRight: S.md }}>
                <Text style={{ fontWeight: "700" }}>Share printer status with INKJETPRINT</Text>
                <P muted small>Lets our support team see status and alarms when you ask for help. Off by default.</P>
              </View>
              <Switch value={m?.business?.sharesPrinterStatus ?? false} onValueChange={(v) => settings.mutate({ sharesPrinterStatus: v })} trackColor={{ true: C.green }} />
            </Row>
          </Card>
        </Section>
      ) : null}

      <Section title="Offers and updates">
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1, paddingRight: S.md }}>
              <Text style={{ fontWeight: "700" }}>Email me news and special offers</Text>
              <P muted small>{mail.data?.pending ? "Check your email and tap the confirm link before we send offers." : "New products, app-only deals and events. Unsubscribe any time."}</P>
            </View>
            <Switch value={mail.data?.subscribed ?? false} onValueChange={(v) => setMail.mutate(v)} trackColor={{ true: C.green }} />
          </Row>
        </Card>
        <Card onPress={() => router.push("/inbox")}>
          <Text style={{ fontWeight: "700" }}>Push notifications</Text>
          <P muted small>Order and quote updates always come through. Offers only if you said yes — change it in your phone's settings.</P>
        </Card>
      </Section>

      {rewards.data?.referral.url ? (
        <Section title="Refer a business">
          <Card>
            <P small>Share your link. When they pay their first printer or machine invoice you get $200 credit (not usable on ink).</P>
            <Button title="Share my link" onPress={() => Share.share({ message: `INKJETPRINT — ANSER coding and packaging machines: ${rewards.data!.referral.url}` })} />
          </Card>
        </Section>
      ) : null}

      <Section title="Tell others">
        <Card>
          <P small>Happy with us? A Google review helps other manufacturers find us. (We don't offer anything for reviews — just tell it how it is.)</P>
          <Button title="Rate us on Google" kind="outline" onPress={() => Linking.openURL(CONTACT.googleReviewUrl)} />
        </Card>
        <Button title="Share the INKJETPRINT app" kind="outline" onPress={() => Share.share({ message: `I use the INKJETPRINT app for ANSER printer warranty, ink orders and support: ${rewards.data?.referral.url || "https://inkjetprint.vercel.app"}` })} />
      </Section>

      <Section title="App">
        <Card onPress={() => router.push("/inbox")}><Text style={{ fontWeight: "700" }}>Notifications</Text></Card>
        <Button title="Sign out" kind="outline" onPress={async () => { await authClient.signOut(); queryClient.clear(); }} />
        <Button
          title="Delete my account"
          kind="ghost"
          onPress={() =>
            Alert.alert("Delete your account?", "This removes your login and personal details. Your business's records stay with INKJETPRINT as required by law.", [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: async () => { await api.me.deleteAccount(); await authClient.signOut(); queryClient.clear(); } },
            ])
          }
        />
        <P muted small>Support any time: {CONTACT.supportPhone}</P>
      </Section>
    </Screen>
  );
}
