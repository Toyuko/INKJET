/** Agent portal — share link, register a lead, website kit, commission (plan 14). No Area Map (v3.1 / admin only). */
import { Share, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@ijp/api-client";
import { formatAud } from "@ijp/shared";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Empty, ErrorNote, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

const SOURCE_LABEL: Record<string, string> = {
  agent: "My contact",
  store_walk: "Store walk",
  event: "Event",
  agent_site: "Website kit",
};

export default function Agent() {
  const status = useQuery({ queryKey: ["agent-status"], queryFn: () => api.agents.status() });
  const d = useQuery({
    queryKey: ["agent-dash"],
    queryFn: () => api.agents.dashboard(),
    enabled: Boolean(status.data?.businessApproved && status.data?.profile?.status === "approved"),
    retry: false,
  });
  const leads = useQuery({
    queryKey: ["agent-leads"],
    queryFn: () => api.agents.leads(),
    enabled: Boolean(d.data),
    retry: false,
  });

  if (status.isLoading) return <Loading />;
  if (status.error) return <Screen><ErrorNote error={status.error} /></Screen>;

  const st = status.data!;
  if (st.needsApplication || !st.profile) {
    return (
      <Screen>
        <Empty
          title="Finish your agent application"
          body="Answer a few questions and accept the agent agreement. We approve agents personally."
          action={<Button title="Apply now" kind="dark" onPress={() => router.push("/agent/apply")} />}
        />
      </Screen>
    );
  }
  if (st.profile.status === "pending") {
    return (
      <Screen>
        <Empty
          title="Application pending"
          body="We've got your agreement. You'll get a notification when you're approved — then your referral link and website kit unlock here."
          action={<Button title="Update application" kind="outline" onPress={() => router.push("/agent/apply")} />}
        />
        {st.link ? <Card><P muted small>Your link is ready for after approval</P><P small>{st.link.url}</P></Card> : null}
      </Screen>
    );
  }
  if (st.profile.status === "declined" || st.profile.status === "suspended") {
    return (
      <Screen>
        <Empty
          title={st.profile.status === "suspended" ? "Agent access suspended" : "Application declined"}
          body="Call 0402 028 140 if you want to talk it through, or update and resubmit your application."
          action={<Button title="Update application" onPress={() => router.push("/agent/apply")} />}
        />
      </Screen>
    );
  }
  if (!st.businessApproved) {
    return (
      <Screen>
        <Empty title="Waiting for account approval" body="Your agent profile is approved, but the business account still needs a final check." />
      </Screen>
    );
  }
  if (d.isLoading) return <Loading />;
  if (d.error) {
    const msg = d.error instanceof ApiError && d.error.status === 403
      ? "Agent portal unlocks after your account is approved."
      : (d.error as Error).message;
    return <Screen><ErrorNote error={new Error(msg)} /></Screen>;
  }

  const dash = d.data!;
  const sum = (s: string) => dash.commission.find((c) => c.status === s)?.total ?? 0;
  const leadRows = leads.data ?? [];

  return (
    <Screen>
      <Card accent={C.green}>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ fontWeight: "800" }}>Agent portal</Text>
          <Pill label={dash.profile?.tier ?? "agent"} colour={C.dark} />
        </Row>
        <P muted small>30% commission on printers and machines. Nothing on consumables.</P>
      </Card>

      {dash.link ? (
        <Card>
          <Text style={{ fontWeight: "800" }}>Your referral link</Text>
          <P small>{dash.link.url}</P>
          <P muted small>{dash.link.clicks} opens · {dash.link.signups} sign-ups</P>
          <Button title="Share my link" onPress={() => Share.share({ message: `INKJETPRINT — ANSER coding and packaging machines: ${dash.link!.url}` })} />
        </Card>
      ) : (
        <Card><P muted small>Your referral link will appear here once it's created on your account.</P></Card>
      )}

      <Row>
        <View style={{ flex: 1 }}><Button title="Register a lead" kind="dark" onPress={() => router.push("/agent/lead")} /></View>
        <View style={{ flex: 1 }}><Button title="Agent library" kind="outline" onPress={() => router.push("/support/downloads")} /></View>
      </Row>
      <Button title="Website kit — put INKJETPRINT products on your site" kind="outline" onPress={() => router.push("/agent/website-kit")} />

      <Section title="At a glance">
        <Row style={{ justifyContent: "space-between" }}>
          <Card style={{ flex: 1 }}><P muted small>Leads</P><Text style={{ fontWeight: "800" }}>{dash.summary.leadTotal}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Open quotes</P><Text style={{ fontWeight: "800" }}>{dash.summary.openQuotes}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Trials</P><Text style={{ fontWeight: "800" }}>{dash.summary.activeTrials}</Text></Card>
        </Row>
      </Section>

      <Section title="Commission">
        <Row style={{ justifyContent: "space-between" }}>
          <Card style={{ flex: 1 }}><P muted small>Pending</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("pending"))}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Payable</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("payable") + sum("approved"))}</Text></Card>
          <Card style={{ flex: 1 }}><P muted small>Paid</P><Text style={{ fontWeight: "800" }}>{formatAud(sum("paid"))}</Text></Card>
        </Row>
      </Section>

      <Section title="Leads">
        {leadRows.length === 0 ? (
          <Empty title="No leads yet" body="Register a contact or share your website kit. Protection starts when we accept the lead." action={<Button title="Register a lead" kind="dark" onPress={() => router.push("/agent/lead")} />} />
        ) : (
          leadRows.map((l) => (
            <Card key={l.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "700", flex: 1 }}>{l.businessName}</Text>
                <Pill label={l.status} colour={l.status === "accepted" ? C.green : l.status === "conflict" ? C.alarm : C.dark} />
              </Row>
              <P muted small>{SOURCE_LABEL[l.source] ?? l.source}{l.protectedUntil ? ` · protected to ${new Date(l.protectedUntil).toLocaleDateString("en-AU")}` : ""}</P>
              {l.need ? <P small>{l.need}</P> : null}
            </Card>
          ))
        )}
      </Section>

      <Section title="News from INKJETPRINT">
        {dash.news.length === 0 ? <P muted small>No news yet.</P> : dash.news.map((n) => <Card key={n.id}><Text style={{ fontWeight: "700" }}>{n.title}</Text><P small>{n.body}</P></Card>)}
      </Section>
      <Section title="Coming soon (Stage 1B)">
        <Card>
          <P small>Allocated companies, consumables discount requests, payout requests, enquiry pins, campaign submissions and area check are not available in this demo build.</P>
          <P muted small>Stage 1A covers application, leads, referral links, commission ledger view, news and website kit.</P>
        </Card>
      </Section>
      <P muted small>Where you act for a customer, tell them you receive a commission from INKJETPRINT.</P>
    </Screen>
  );
}
