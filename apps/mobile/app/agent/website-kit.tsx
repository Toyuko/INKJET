/**
 * Agent website kit (v3 decision 55). One line of code puts an INKJETPRINT product showcase with an enquiry form on the
 * agent's own website. No prices. Enquiries arrive as leads for the agent, with lead protection once accepted.
 */
import * as Clipboard from "expo-clipboard";
import { Alert, Linking, Share, Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, ErrorNote, Loading, P, Screen, Section } from "@/components/ui";

export default function WebsiteKit() {
  const kit = useQuery({ queryKey: ["website-kit"], queryFn: () => api.websiteKit.get(), retry: false });
  if (kit.error) {
    return (
      <Screen>
        <ErrorNote error={kit.error} />
        <P muted small>The website kit unlocks after your agent application is approved. Enquiries attribute to your referral code and become leads with the same protection rules as leads you register in the app.</P>
        <Button title="Back to agent portal" kind="outline" onPress={() => router.back()} />
      </Screen>
    );
  }
  if (!kit.data) return <Loading />;
  const k = kit.data;
  return (
    <Screen>
      <Card accent={C.green}>
        <Text style={{ fontWeight: "800" }}>Your showcase</Text>
        <P small>ANSER printers and IJP-MTI machines with photos, descriptions and an enquiry form. Every enquiry comes to us as your lead — no prices on the embed.</P>
        <Button title="Preview" kind="outline" onPress={() => Linking.openURL(k.previewUrl)} />
      </Card>
      <Section title="Add it to your website">
        <Card>
          <P small>Send this to whoever looks after your website. It goes on any page, like a YouTube video.</P>
          <Text selectable style={{ fontFamily: "Courier", fontSize: 12, marginVertical: 8 }}>{k.iframe}</Text>
          <Button title="Copy the code" onPress={async () => { await Clipboard.setStringAsync(k.iframe); Alert.alert("Copied"); }} />
          <Button title="Email it to my web person" kind="outline" onPress={() => Share.share({ message: `Please add this to our website (a product page or our Coding & Marking page):\n\n${k.iframe}` })} />
        </Card>
      </Section>
      <Section title="Or just link to it">
        <Card>
          <P small>{k.previewUrl}</P>
          <Button title="Copy link" kind="outline" onPress={async () => { await Clipboard.setStringAsync(k.previewUrl); Alert.alert("Copied"); }} />
        </Card>
      </Section>
      <Section title="Photos, brochures and wording">
        <Card onPress={() => router.push({ pathname: "/support/downloads", params: { section: "Agent website kit" } })}>
          <Text style={{ fontWeight: "700" }}>Website-ready product pack</Text>
          <P muted small>Official product photos (white background and in use), short descriptions and unbranded brochures. No prices.</P>
        </Card>
      </Section>
      <Section title="Rules">
        {k.rules.map((r) => <P key={r} small>• {r}</P>)}
      </Section>
    </Screen>
  );
}
