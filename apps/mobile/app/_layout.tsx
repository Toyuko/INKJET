import { useEffect } from "react";
import { Platform } from "react-native";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { api, authClient, queryClient, setBusinessId } from "@/lib/api";
import { hydrateCart } from "@/lib/cart";
import { flushConsoleQueue } from "@/lib/printerNet";
import { C } from "@/lib/theme";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
});

function useMe() {
  const session = authClient.useSession();
  const me = useQuery({ queryKey: ["me", session.data?.user.id], queryFn: () => api.me.get(), enabled: Boolean(session.data) });
  useEffect(() => setBusinessId(me.data?.business?.id ?? null), [me.data?.business?.id]);
  return { session, me };
}

async function registerPush() {
  if (!Device.isDevice) return;
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.me.pushToken(token, Platform.OS === "ios" ? "ios" : "android");
}

function Root() {
  const { session } = useMe();
  useEffect(() => {
    void hydrateCart();
  }, []);
  useEffect(() => {
    if (!session.data) return;
    void registerPush().catch(() => undefined);
    void flushConsoleQueue();
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const link = r.notification.request.content.data?.link as string | undefined;
      if (link?.startsWith("inkjetprint://")) router.push(link.replace("inkjetprint://", "/") as never);
    });
    return () => sub.remove();
  }, [session.data]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.dark },
          headerTintColor: "#fff",
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: C.bgAlt },
          headerBackButtonDisplayMode: "minimal",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="account/add-business" options={{ title: "Add your business", presentation: "modal" }} />
        <Stack.Screen name="console/index" options={{ title: "Printer Console" }} />
        <Stack.Screen name="console/add" options={{ title: "Add a printer", presentation: "modal" }} />
        <Stack.Screen name="console/[id]" options={{ title: "Printer" }} />
        <Stack.Screen name="console/web" options={{ title: "Web Console" }} />
        <Stack.Screen name="scan" options={{ title: "Scan", presentation: "fullScreenModal", headerShown: false }} />
        <Stack.Screen name="chat/[type]/[id]" options={{ title: "Chat" }} />
        <Stack.Screen name="s/[code]" options={{ title: "Shared link", headerShown: false }} />
        <Stack.Screen name="r/[code]" options={{ title: "Invitation" }} />
        <Stack.Screen name="reset" options={{ title: "Reset password", presentation: "modal" }} />
        <Stack.Screen name="software/index" options={{ title: "Printer software" }} />
        <Stack.Screen name="software/nexlink" options={{ title: "NexLink" }} />
        <Stack.Screen name="quote/request" options={{ title: "Request a quote" }} />
        <Stack.Screen name="printers/register" options={{ title: "Register a printer" }} />
        <Stack.Screen name="refer" options={{ title: "Refer a business" }} />
        <Stack.Screen name="line-machine" options={{ title: "My line" }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Root />
    </QueryClientProvider>
  );
}
