import { Tabs, router } from "expo-router";
import { Pressable, Text, type ColorValue } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { api, authClient } from "@/lib/api";
import { C } from "@/lib/theme";

const icon = (glyph: string) => ({ color }: { color: ColorValue; focused: boolean; size: number }) => (
  <Text style={{ fontSize: 20, color: typeof color === "string" || typeof color === "number" ? color : C.green }}>{glyph}</Text>
);

export default function TabsLayout() {
  const session = authClient.useSession();
  const inbox = useQuery({ queryKey: ["inbox"], queryFn: () => api.inbox.list(), enabled: Boolean(session.data), refetchInterval: 60_000 });
  const unread = inbox.data?.filter((n) => !n.readAt).length ?? 0;
  const bell = () => (
    <Pressable onPress={() => router.push("/inbox")} hitSlop={12} style={{ paddingHorizontal: 16 }}>
      <Text style={{ color: "#fff", fontSize: 18 }}>{unread ? `🔔 ${unread}` : "🔔"}</Text>
    </Pressable>
  );
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.dark },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "800" },
        headerRight: bell,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: "#9A9A9A",
        tabBarStyle: { backgroundColor: C.dark, borderTopColor: "#222" },
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", headerTitle: "INKJETPRINT", tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="shop" options={{ title: "Shop", tabBarIcon: icon("▦") }} />
      <Tabs.Screen name="printers" options={{ title: "My Printers", tabBarIcon: icon("⎙") }} />
      <Tabs.Screen name="support" options={{ title: "Support", tabBarIcon: icon("✚") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("●") }} />
    </Tabs>
  );
}
