/**
 * Scanner: printer QR tags (open, register or claim the printer) and Wi-Fi dongle labels (MAC barcode).
 * If a dongle label has no barcode, the user types the 12-character MAC instead.
 */
import { useState } from "react";
import { Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useLocalSearchParams } from "expo-router";
import { extractMacFromText } from "@ijp/shared";
import { api } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button } from "@/components/ui";

export default function Scan() {
  const { mode = "qr", returnTo } = useLocalSearchParams<{ mode?: "qr" | "mac"; returnTo?: string }>();
  const [perm, request] = useCameraPermissions();
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!perm) return <View style={{ flex: 1, backgroundColor: "#000" }} />;
  if (!perm.granted)
    return (
      <View style={{ flex: 1, backgroundColor: C.dark, padding: S.xl, justifyContent: "center", gap: S.md }}>
        <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>Allow the camera to scan printer QR tags and dongle labels.</Text>
        <Button title="Allow camera" onPress={request} />
        <Button title="Cancel" kind="outline" onPress={() => router.back()} />
      </View>
    );

  async function onScan(data: string) {
    if (done) return;
    if (mode === "mac") {
      const mac = extractMacFromText(data);
      if (!mac) return setMsg("That code isn't a MAC address. Try the other barcode on the label, or type it.");
      setDone(true);
      router.replace({ pathname: (returnTo ?? "/console/add") as never, params: { mac } });
      return;
    }
    const code = data.match(/\/q\/([A-Za-z0-9_-]+)/)?.[1];
    if (!code) return setMsg("That isn't an INKJETPRINT printer tag.");
    setDone(true);
    try {
      const r = await api.printers.qr(code);
      if (r.action === "open") router.replace(`/printers/${r.equipmentId}`);
      else if (r.action === "claim") router.replace({ pathname: "/printers/register", params: { qrCode: code } });
      else if (r.action === "sign_in") router.replace("/(auth)/sign-in");
      else setMsg("This printer is registered to another business. Call us on 0402 028 140.");
    } catch (e) {
      setDone(false);
      setMsg((e as Error).message);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ["qr", "datamatrix", "code128", "code39", "ean13"] }} onBarcodeScanned={(r) => void onScan(r.data)} />
      <View style={{ position: "absolute", bottom: 40, left: 20, right: 20, gap: S.sm }}>
        <Text style={{ color: "#fff", textAlign: "center", fontWeight: "700" }}>{msg ?? (mode === "mac" ? "Point at the barcode on the Wi-Fi dongle label" : "Point at the QR tag on the printer")}</Text>
        <Button title="Cancel" kind="outline" onPress={() => router.back()} />
      </View>
    </View>
  );
}
