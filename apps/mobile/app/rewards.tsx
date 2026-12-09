/**
 * Rewards (v3.3 section 7): points wallet, rewards to choose, vouchers, Partner Rate, season, offers, ways to earn.
 * The legacy loyalty + video reward section (plan 12.7) stays below until Robin answers Q1 (video vouchers vs H1).
 * No prices here (H2): points and percentages only; money values appear only on a reviewed quote.
 */
import { Alert, Share, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { WAYS_TO_EARN_LABELS } from "@ijp/api-client";
import { api, queryClient } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Banner, Button, Card, ErrorNote, Loading, P, Progress, Screen, Section } from "@/components/ui";

const EARN_LINKS: Record<string, string> = {
  register_printers: "/printers/register",
  add_line_machines: "/(tabs)/printers",
  refer_business: "/refer?type=A",
  refer_supplier: "/refer?type=B",
  introduce_seller: "/refer?type=C",
  upload_video: "/video-upload",
  list_old_equipment: "/trade-in",
};

const date = (d: string) => new Date(d).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

export default function Rewards() {
  const v33 = useQuery({ queryKey: ["v33-rewards"], queryFn: () => api.v33.rewards() });
  const q = useQuery({ queryKey: ["rewards"], queryFn: () => api.rewards.get() });
  const pick = useMutation({
    mutationFn: (v: { claimId: string; index: number }) => api.v33.chooseReward(v.claimId, v.index),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["v33-rewards"] }),
  });
  const choose = useMutation({
    mutationFn: (v: { videoId: string; type: "video_ink" | "video_cartridge" | "video_printer" }) => api.rewards.chooseVideoReward(v.videoId, v.type),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rewards"] }),
  });
  if (v33.isLoading && q.isLoading) return <Loading />;
  const w = v33.data;
  const r = q.data;
  return (
    <Screen refreshing={v33.isFetching} onRefresh={() => { void v33.refetch(); void q.refetch(); }}>
      <ErrorNote error={v33.error} />
      {w ? (
        <>
          <Card accent={C.green}>
            <Text style={{ fontWeight: "800", fontSize: 16 }}>Points</Text>
            <Text accessibilityLabel={`${w.wallet.points} points available`} style={{ fontSize: 32, fontWeight: "800", color: C.text }}>{w.wallet.points.toLocaleString("en-AU")}</Text>
            {w.wallet.pendingPoints ? <P muted small>{w.wallet.pendingPoints.toLocaleString("en-AU")} more points unlock when the invoice is paid.</P> : null}
            {w.wallet.expiringSoon.map((e) => <P key={e.on} small>{e.points.toLocaleString("en-AU")} points expire {date(e.on)}</P>)}
            <P muted small>Use points on your next quote. {w.canSpend ? "" : "Only someone who can accept quotes can use them."}</P>
          </Card>

          {w.partnerRate ? (
            <Card>
              <Text style={{ fontWeight: "800" }}>Partner Rate {w.partnerRate.percent}%</Text>
              <P muted small>{w.partnerRate.status === "active" ? "Off your own consumables while your seller stays active." : w.partnerRate.status === "paused" ? "Paused — it comes back when your seller makes another sale." : "Ended."}</P>
            </Card>
          ) : null}

          {w.choices.map((ch) => (
            <Card key={ch.id} accent={C.green}>
              <Text style={{ fontWeight: "800" }}>{ch.reward} — pick your reward</Text>
              {!w.canChoose ? <P muted small>Ask the account owner or purchaser to choose.</P> : null}
              {ch.options.map((o) => (
                <Button key={o.index} title={o.label} kind="outline" disabled={!w.canChoose} loading={pick.isPending}
                  onPress={() => Alert.alert("Choose this reward?", o.label, [{ text: "Cancel" }, { text: "Choose", onPress: () => pick.mutate({ claimId: ch.id, index: o.index }) }])} />
              ))}
            </Card>
          ))}
          <ErrorNote error={pick.error} />

          {w.vouchers.length ? (
            <Section title="Vouchers">
              {w.vouchers.map((v) => (
                <Card key={v.id}>
                  <Text style={{ fontWeight: "700" }}>{v.percent ? `${Math.round(v.percent * 100)}% off` : "Voucher"}{v.maxCartridges ? ` up to ${v.maxCartridges} cartridges` : ""}</Text>
                  <P muted small>{v.code ? `${v.code} · ` : ""}Expires {date(v.expiresAt)}</P>
                </Card>
              ))}
            </Section>
          ) : null}

          {w.season ? <Banner tone="info" title={w.season.name} body={`Ends ${date(w.season.endsAt)}`} /> : null}
          {w.offers.map((o) => (
            <Card key={o.id} accent={o.isFlash ? C.status.not_reachable : undefined}>
              <Text style={{ fontWeight: "800" }}>{o.name}</Text>
              {o.shortDescription ? <P small>{o.shortDescription}</P> : null}
              <P muted small>Ends {date(o.endsAt)}</P>
              {o.fullTerms ? <Button title="Terms" kind="ghost" onPress={() => Alert.alert(o.name, o.fullTerms!)} /> : null}
            </Card>
          ))}

          <Section title="Ways to earn">
            {w.waysToEarn.map((x) => (
              <Card key={x.key} onPress={() => router.push(EARN_LINKS[x.key] as never)}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: S.sm, minHeight: 28, alignItems: "center" }}>
                  <Text style={{ fontWeight: "700", flex: 1 }}>{WAYS_TO_EARN_LABELS[x.key] ?? x.key}</Text>
                  <Text style={{ color: x.done ? C.green : C.muted, fontWeight: "700" }}>{x.done ? `${x.done} done` : "Start ›"}</Text>
                </View>
              </Card>
            ))}
          </Section>

          <Button title="Refer a business" onPress={() => router.push("/refer")} />
          {w.referralLink ? <Button title="Share my referral link" kind="outline" onPress={() => Share.share({ message: w.referralLink!.url })} /> : null}
          <P muted small>Points expire {w.programme.pointsExpiryMonths} months after they're earned, oldest first. Points and vouchers have no cash value, belong to the business, and are reversed if an order is refunded.</P>
        </>
      ) : null}

      {r ? (
        <Section title="Cartridge loyalty and video rewards">
          <Card>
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
          {r.vouchers.map((v) => <Card key={v.id}><Text style={{ fontWeight: "700" }}>{v.label}</Text><P muted small>Expires {date(v.expiresAt)}</P></Card>)}
          {r.creditCents > 0 ? <Card><Text style={{ fontWeight: "700" }}>Referral credit</Text><P muted small>For printers, machines, parts or service — not ink.</P></Card> : null}
        </Section>
      ) : null}
    </Screen>
  );
}
