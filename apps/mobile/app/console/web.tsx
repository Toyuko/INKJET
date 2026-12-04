/**
 * The printer's own Web Console inside the app (SPH: http://192.168.83.1). Only private-network http URLs
 * are allowed — any other navigation is blocked (Android cleartext rule, plan 09.3).
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { isPrivateIpv4 } from "@ijp/shared";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { PrinterNet } from "../../modules/printer-net";

function allowed(url: string) {
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") && isPrivateIpv4(u.hostname);
  } catch {
    return url.startsWith("about:");
  }
}

export default function WebConsole() {
  const { url, printerId, ssid } = useLocalSearchParams<{ url: string; printerId: string; ssid?: string }>();
  const nav = useNavigation();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    nav.setOptions({ title: ssid || "Web Console" });
    return () => {
      if (ssid) void PrinterNet.leaveWifi(ssid);
      void api.console.commands([{ printerId, command: "open_web_console", network: ssid || "site", device: "phone", result: failed ? "error" : "ok", at: new Date().toISOString() }]).catch(() => undefined);
    };
  }, []);

  if (!url || !allowed(url)) return <Text style={{ padding: 24 }}>This address isn't a printer on your local network.</Text>;
  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      <WebView
        source={{ uri: url }}
        originWhitelist={["http://*", "https://*"]}
        onShouldStartLoadWithRequest={(r) => allowed(r.url)}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        mixedContentMode="always"
        setSupportMultipleWindows={false}
        javaScriptEnabled
        domStorageEnabled
      />
      {loading ? <ActivityIndicator style={{ position: "absolute", top: 24, alignSelf: "center" }} color={C.green} /> : null}
      {failed ? (
        <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 16, backgroundColor: C.dark }}>
          <Text style={{ color: "#fff" }}>Can't reach the Web Console. Check you're on the printer's Wi-Fi ({ssid || "site network"}) and the dongle is fully inserted.</Text>
        </View>
      ) : null}
    </View>
  );
}
