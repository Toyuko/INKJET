/** Referral deep link: inkjetprint://r/<code> — open sign-up with the referral code pre-filled. */
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api";
import { Button, Card, Empty, Loading, P, Screen } from "@/components/ui";

export default function ReferralDeepLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [info, setInfo] = useState<{ referredBy: string; event: string | null } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    void api.raw
      .get<{ referredBy: string; kind: string; event: string | null }>(`/v1/r/${encodeURIComponent(code)}`)
      .then((r) => {
        if (!cancelled) setInfo({ referredBy: r.referredBy, event: r.event });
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
          title="This link isn't active"
          body="You can still create an account."
          action={<Button title="Request access" onPress={() => router.replace("/(auth)/sign-up")} />}
        />
      </Screen>
    );
  }

  if (!info) return <Loading />;

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>
        {info.event ? `Welcome from ${info.event}` : `${info.referredBy} invited you`}
      </Text>
      <Card>
        <P>Create your account with your ABN. This code will be applied automatically:</P>
        <Text style={{ fontSize: 22, fontWeight: "800", letterSpacing: 2, marginTop: 8 }}>{code.toUpperCase()}</Text>
        <P muted small>Credit applies once your first printer or machine order is paid — never on ink or cartridges.</P>
      </Card>
      <Button title="Request access" onPress={() => router.replace({ pathname: "/(auth)/sign-up", params: { ref: code } })} />
      <Button title="I already have an account" kind="outline" onPress={() => router.replace("/(auth)/sign-in")} />
    </Screen>
  );
}
