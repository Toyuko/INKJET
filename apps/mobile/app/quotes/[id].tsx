/** One quote: lines, PDF, Accept (name, position, PO number / PO file, payment), Decline, Ask a question. */
import { useState } from "react";
import { Alert, Linking, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { formatAud, type QuoteLine } from "@ijp/shared";
import { api, queryClient } from "@/lib/api";
import { pickFile } from "@/lib/upload";
import { C } from "@/lib/theme";
import { Chat } from "@/components/Chat";
import { Button, Card, Choice, ErrorNote, Field, Loading, P, Pill, Row, Screen, Section } from "@/components/ui";

export default function QuoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ["quote", id], queryFn: () => api.quotes.get(id), refetchInterval: (d) => ((d.state.data as { status?: string } | undefined)?.status === "requested" ? 4000 : false) });
  const pms = useQuery({ queryKey: ["payment-methods"], queryFn: () => api.payments.list() });
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [po, setPo] = useState("");
  const [poFile, setPoFile] = useState<{ key: string; name: string } | null>(null);
  const [pay, setPay] = useState<"card" | "becs" | "xero_link" | "terms">("terms");
  const [pm, setPm] = useState<string | null>(null);
  const accept = useMutation({
    mutationFn: () => api.quotes.accept(id, { name, position, poNumber: po || undefined, poFileKey: poFile?.key, pay, paymentMethodId: pm ?? undefined }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
      Alert.alert("Accepted", "Thanks — your invoice is on its way.");
      router.back();
    },
  });
  if (!q.data) return <Loading />;
  const d = q.data as unknown as { status: string; requestNo: string; xeroQuoteNumber: string | null; lines: QuoteLine[] | null; subtotalCents: number | null; gstCents: number | null; totalCents: number | null; expiresAt: string | null; pdfUrl: string | null };
  const open = d.status === "sent" || d.status === "viewed";

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <Text style={{ fontWeight: "800", fontSize: 18 }}>{d.xeroQuoteNumber ?? d.requestNo}</Text>
          <Pill label={d.status === "requested" || d.status === "draft" ? "Being prepared" : d.status} colour={open ? C.green : C.dark} />
        </Row>
        {d.status === "requested" ? <P muted small>Creating your quote in Xero…</P> : null}
        {(d.lines ?? []).map((l, i) => (
          <Row key={i} style={{ justifyContent: "space-between" }}>
            <Text style={{ flex: 1, color: l.amountCents < 0 ? C.greenDark : C.text }}>{l.qty > 1 ? `${l.qty} × ` : ""}{l.description}</Text>
            <Text style={{ fontWeight: "700" }}>{formatAud(l.amountCents)}</Text>
          </Row>
        ))}
        {d.totalCents != null ? (
          <>
            <Row style={{ justifyContent: "space-between" }}><P muted>GST</P><P>{formatAud(d.gstCents ?? 0)}</P></Row>
            <Row style={{ justifyContent: "space-between" }}><Text style={{ fontWeight: "800" }}>Total inc GST</Text><Text style={{ fontWeight: "800", fontSize: 18 }}>{formatAud(d.totalCents)}</Text></Row>
          </>
        ) : null}
        {d.expiresAt ? <P muted small>Valid to {new Date(d.expiresAt).toLocaleDateString("en-AU")}</P> : null}
        {d.pdfUrl ? <Button title="Quote PDF" kind="outline" onPress={() => Linking.openURL(d.pdfUrl!)} /> : null}
      </Card>

      {open ? (
        <Section title="Accept">
          <Field label="Your name" value={name} onChangeText={setName} />
          <Field label="Position" value={position} onChangeText={setPosition} />
          <Field label="PO number (optional)" value={po} onChangeText={setPo} />
          <Button title={poFile ? `PO attached: ${poFile.name}` : "Attach PO (PDF or photo)"} kind="outline" onPress={async () => setPoFile(await pickFile("po"))} />
          <Choice value={pay} onChange={setPay} options={[{ value: "terms", label: "Account terms / PO" }, { value: "card", label: "Saved card" }, { value: "becs", label: "BECS direct debit" }, { value: "xero_link", label: "Pay from invoice link" }]} />
          {pay === "card" || pay === "becs" ? (
            <Choice value={pm} onChange={setPm} options={(pms.data ?? []).filter((m) => (pay === "card" ? m.type === "card" : m.type !== "card")).map((m) => ({ value: m.id, label: `${m.brand ?? m.type} •••• ${m.last4}` }))} />
          ) : null}
          <P muted small>No card surcharge. Large equipment orders are best paid by BECS or bank transfer.</P>
          <ErrorNote error={accept.error} />
          <Button title="Accept quote" disabled={name.length < 2 || position.length < 2 || ((pay === "card" || pay === "becs") && !pm)} loading={accept.isPending} onPress={() => accept.mutate()} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button
                title="Decline"
                kind="ghost"
                onPress={() =>
                  Alert.alert("Why are you declining?", undefined, (["price", "timing", "product", "elsewhere", "other"] as const).map((r) => ({ text: { price: "Price", timing: "Timing", product: "Product not right", elsewhere: "Bought elsewhere", other: "Other" }[r], onPress: async () => { await api.quotes.decline(id, r); void q.refetch(); } })))
                }
              />
            </View>
          </Row>
        </Section>
      ) : d.status === "expired" ? (
        <Button title="Re-request at current pricing" onPress={async () => { await api.quotes.rerequest(id); router.replace("/quotes"); }} />
      ) : null}

      <Section title="Ask a question">
        <Chat type="quote" id={id} />
      </Section>
    </Screen>
  );
}
