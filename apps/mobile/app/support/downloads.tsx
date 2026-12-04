/** Downloads library — one list with sections, search and product filter. Access checked on the server per file. */
import { useState } from "react";
import { Linking, Share, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Field, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

const tidy = (s: string) => s.replace(/^\d+\s*/, "").replace(/ - .*$/, "");

export default function Downloads() {
  const [q, setQ] = useState("");
  const list = useQuery({ queryKey: ["downloads", q], queryFn: () => api.downloads.list({ q: q.trim() || undefined }) });
  const groups = new Map<string, NonNullable<typeof list.data>>();
  for (const d of list.data ?? []) groups.set(d.section, [...(groups.get(d.section) ?? []), d]);

  async function open(id: string) {
    const r = await api.downloads.link(id);
    await Linking.openURL(r.url);
  }

  return (
    <Screen>
      <Field label="Search" placeholder="SPH manual, protocol, SDS…" value={q} onChangeText={setQ} />
      {list.isLoading ? <Loading /> : null}
      {[...groups.entries()].map(([section, docs]) => (
        <Section key={section} title={tidy(section)}>
          {docs.map((d) => (
            <Card key={d.id} onPress={d.locked ? undefined : () => void open(d.id)}>
              <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ fontWeight: "700", flex: 1, color: d.locked ? C.muted : C.text }}>{d.title}</Text>
                <Pill label={d.fileType} colour={C.dark} light />
              </Row>
              <P muted small>{[d.product, d.sizeMb ? `${d.sizeMb} MB` : null, d.updatedLabel].filter(Boolean).join(" · ")}</P>
              {d.locked ? <P small style={{ color: C.amber }}>🔒 {d.lockReason}</P> : null}
              {!d.locked && d.fileType === "PDF" ? (
                <View style={{ alignSelf: "flex-start" }}>
                  <Button title="Share link" kind="ghost" onPress={async () => { const s = await api.downloads.share("document", d.id); await Share.share({ message: `${d.title}: ${s.url}` }); }} />
                </View>
              ) : null}
            </Card>
          ))}
        </Section>
      ))}
    </Screen>
  );
}
