/** Deep link from push: inkjetprint://chat/<type>/<id> — opens the matching chat thread. */
import { Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Chat } from "@/components/Chat";
import { Screen, Section } from "@/components/ui";

const TITLES: Record<string, string> = {
  quote: "Quote chat",
  ticket: "Support chat",
  team_request: "Team request",
  team_group: "Team chat",
  trial: "Trial chat",
  rfq: "RFQ chat",
};

export default function ChatDeepLink() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const title = TITLES[type] ?? "Chat";
  return (
    <Screen>
      <Text style={{ fontSize: 20, fontWeight: "800" }}>{title}</Text>
      <Section title="Messages">
        <Chat type={type} id={id} />
      </Section>
    </Screen>
  );
}
