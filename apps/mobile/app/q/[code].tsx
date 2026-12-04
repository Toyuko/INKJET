/** Printer QR tag (https://app.inkjetprint.com.au/q/<code>) — open, claim or register the printer. */
import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api";
import { Loading } from "@/components/ui";

export default function QrTag() {
  const { code } = useLocalSearchParams<{ code: string }>();
  useEffect(() => {
    void api.printers
      .qr(code)
      .then((r) => {
        if (r.action === "open") router.replace(`/printers/${r.equipmentId}`);
        else if (r.action === "claim") router.replace({ pathname: "/printers/register", params: { qrCode: code, model: r.model ?? "", serialHint: r.serialHint ?? "" } });
        else router.replace("/(auth)/sign-in");
      })
      .catch(() => router.replace("/(tabs)/printers"));
  }, [code]);
  return <Loading />;
}
