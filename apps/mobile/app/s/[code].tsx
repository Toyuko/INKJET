/** Shared link deep route: inkjetprint://s/<code> — resolve via public API, never show prices. */
import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api";
import { Button, Empty, Loading, Screen } from "@/components/ui";

export default function ShareDeepLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    void api.raw
      .get<{ targetType: string; targetId: string | null }>(`/v1/share/${encodeURIComponent(code)}`)
      .then((s) => {
        if (cancelled) return;
        if (s.targetType === "product" && s.targetId) router.replace(`/product/${s.targetId}`);
        else if (s.targetType === "document") router.replace("/support/downloads");
        else if (s.targetType === "video") router.replace({ pathname: "/watch", params: s.targetId ? { v: s.targetId } : {} });
        else router.replace("/(tabs)/shop");
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (failed) {
    return (
      <Screen>
        <Empty
          title="This link has expired"
          body="Ask the person who sent it for a new one."
          action={<Button title="Go to the shop" onPress={() => router.replace("/(tabs)/shop")} />}
        />
      </Screen>
    );
  }
  return <Loading />;
}
