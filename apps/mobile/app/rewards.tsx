/** Rewards — loyalty progress, vouchers, credit, referral; choose a video reward after approval (plan 12.7). */
import { Alert, Share, Text } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Loading, P, Progress, Screen, Section } from "@/components/ui";

export default function Rewards() {
  const q = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get() });
  const choose = useMutation({
    mutationFn: (v: { videoId: string; type: "video_ink" | "video_cartridge" | "video_printer" }) => api.rewards.chooseVideoReward(v.videoId, v.type),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rewards"] }),
  });
  if (!q.data) return <Loading />;
  const r = q.data;
  return (
    <Screen>
      <Card>
        <Text style={{ fontWeight: "800", fontSize: 16 }}>Cartridge loyalty</Text>
        <Progress value={r.loyalty.into} max={r.loyalty.threshold} label={r.loyalty.label} />
        <P muted small>Every paid cartridge counts (an XL counts as 4). One printer voucher can be used per quarter.</P>
      </Card>
      {r.pendingVideoRewards.map((p) => (
        <Card key={p.videoId} accent={C.green}>
          <Text style={{ fontWeight: "800" }}>Video approved — pick your reward</Text>
          {p.options.map((o) => (
            <Button key={o.type} title={o.label} kind="outline" onPress={() => Alert.alert("Choose this reward?", o.label, [{ text: "Cancel" }, { text: "Choose", onPress: () => choose.mutate({ videoId: p.videoId, type: o.type as "video_ink" }) }])} />
          ))}
        </Card>
      ))}
      <Section title="Vouchers">
        {r.vouchers.length ? r.vouchers.map((v) => <Card key={v.id}><Text style={{ fontWeight: "700" }}>{v.label}</Text><P muted small>Expires {new Date(v.expiresAt).toLocaleDateString("en-AU")}</P></Card>) : <P muted>No vouchers yet.</P>}
      </Section>
      {r.creditCents > 0 ? <Card><Text style={{ fontWeight: "700" }}>Referral credit ${(r.creditCents / 100).toFixed(0)}</Text><P muted small>For printers, machines, parts or service — not ink.</P></Card> : null}
      <Button title="Upload a video for a reward" onPress={() => router.push("/video-upload")} />
      {r.referral.url ? <Button title="Share my referral link" kind="outline" onPress={() => Share.share({ message: r.referral.url })} /> : null}
      <P muted small>Vouchers and credit have no cash value, can't be transferred and are reversed if an order is refunded.</P>
    </Screen>
  );
}
