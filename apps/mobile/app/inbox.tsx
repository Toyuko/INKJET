import { Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Card, Empty, P, Screen } from "@/components/ui";

export default function Inbox() {
  const q = useQuery({ queryKey: ["inbox"], queryFn: () => api.inbox.list() });
  if (!(q.data ?? []).length) return <Screen><Empty title="No notifications" /></Screen>;
  return (
    <Screen>
      {(q.data ?? []).map((n) => (
        <Card
          key={n.id}
          accent={n.readAt ? undefined : C.green}
          onPress={async () => {
            await api.inbox.read(n.id);
            if (n.link?.startsWith("inkjetprint://")) router.push(n.link.replace("inkjetprint://", "/") as never);
            void q.refetch();
          }}
        >
          <Text style={{ fontWeight: n.readAt ? "600" : "800" }}>{n.title}</Text>
          <P small>{n.body}</P>
          <P muted small>{new Date(n.createdAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}</P>
        </Card>
      ))}
    </Screen>
  );
}
