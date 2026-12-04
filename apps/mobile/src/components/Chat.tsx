/** Chat thread used on team requests, groups, quotes, tickets, trials and RFQs. Polls every 10 s (push brings new messages). */
import { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { pickMedia } from "@/lib/upload";
import { C, S } from "@/lib/theme";
import { Button, Field, Row } from "./ui";

export function Chat({ type, id }: { type: string; id: string }) {
  const q = useQuery({ queryKey: ["chat", type, id], queryFn: () => api.chat.thread(type, id), refetchInterval: 10_000 });
  const [body, setBody] = useState("");
  const send = useMutation({
    mutationFn: (b: { body?: string; attachmentKeys?: string[] }) => api.chat.send(type, id, b),
    onSuccess: () => {
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["chat", type, id] });
    },
  });
  return (
    <View style={{ gap: S.sm }}>
      {(q.data?.messages ?? []).map((m) => (
        <View key={m.id} style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "85%", backgroundColor: m.mine ? C.green : "#fff", borderRadius: 12, padding: 10, borderWidth: m.mine ? 0 : 1, borderColor: C.border }}>
          {!m.mine ? <Text style={{ fontSize: 11, fontWeight: "700", color: C.muted }}>{m.author}</Text> : null}
          {m.body ? <Text style={{ color: m.mine ? "#fff" : C.text }}>{m.body}</Text> : null}
          {m.attachments.length ? <Text style={{ color: m.mine ? "#fff" : C.muted, fontSize: 12 }}>📎 {m.attachments.length} attachment(s)</Text> : null}
          <Text style={{ fontSize: 10, color: m.mine ? "#eef6e4" : C.faint, marginTop: 2 }}>{new Date(m.at).toLocaleString("en-AU", { dateStyle: "short", timeStyle: "short" })}</Text>
        </View>
      ))}
      <Field label="Message" value={body} onChangeText={setBody} multiline placeholder="Type a message" />
      <Row>
        <View style={{ flex: 1 }}><Button title="Photo" kind="outline" onPress={async () => { const k = await pickMedia("chat"); if (k) send.mutate({ attachmentKeys: [k] }); }} /></View>
        <View style={{ flex: 2 }}><Button title="Send" disabled={!body.trim()} loading={send.isPending} onPress={() => send.mutate({ body: body.trim() })} /></View>
      </Row>
    </View>
  );
}
