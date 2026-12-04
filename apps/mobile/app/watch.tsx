/** Watch tab — our YouTube channel (cached on the server) in the official embedded player, plus branded hosted videos. */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import YoutubePlayer from "react-native-youtube-iframe";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { S } from "@/lib/theme";
import { Empty, Loading, Screen, Section } from "@/components/ui";

export default function Watch() {
  const params = useLocalSearchParams<{ v?: string }>();
  const [playing, setPlaying] = useState<string | null>(params.v ?? null);
  const q = useQuery({ queryKey: ["watch"], queryFn: () => api.watch() });
  if (q.isLoading) return <Loading />;
  const lists = q.data?.youtube ?? [];
  return (
    <Screen>
      {playing ? <YoutubePlayer height={210} play videoId={playing} /> : null}
      {!lists.length ? <Empty title="Videos coming soon" body="Our YouTube channel will show here once it's connected." /> : null}
      {lists.map((pl) => (
        <Section key={pl.id} title={pl.title}>
          {pl.videos.slice(0, 12).map((v) => (
            <Pressable key={v.id} onPress={() => setPlaying(v.id)} style={{ flexDirection: "row", gap: S.md, alignItems: "center", backgroundColor: "#fff", borderRadius: 10, padding: S.sm }}>
              <Image source={{ uri: v.thumb }} style={{ width: 120, height: 68, borderRadius: 6 }} />
              <View style={{ flex: 1 }}><Text style={{ fontWeight: "600" }} numberOfLines={2}>{v.title}</Text></View>
            </Pressable>
          ))}
        </Section>
      ))}
    </Screen>
  );
}
