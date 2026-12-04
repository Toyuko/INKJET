/** People and permissions — owner sets role, price permission, pay limit, approve requests and Control printers. */
import { Share, Switch, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, queryClient } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, Card, Choice, P, Row, Screen, Section } from "@/components/ui";

const TOGGLES = [
  { key: "pricePermission", label: "See prices" },
  { key: "canPay", label: "Pay with saved card" },
  { key: "canApproveRequests", label: "Approve team requests" },
  { key: "canControlPrinters", label: "Control printers (start / stop)" },
] as const;

export default function Members() {
  const q = useQuery({ queryKey: ["members"], queryFn: () => api.business.members() });
  const upd = useMutation({ mutationFn: ({ id, b }: { id: string; b: Record<string, unknown> }) => api.business.updateMember(id, b), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["members"] }) });
  const invite = useMutation({ mutationFn: (role: "purchaser" | "operator") => api.business.invite({ role }), onSuccess: (r) => Share.share({ message: `Join our team on the INKJETPRINT app: ${r.url}` }) });
  return (
    <Screen>
      <Row>
        <View style={{ flex: 1 }}><Button title="Invite an operator" onPress={() => invite.mutate("operator")} /></View>
        <View style={{ flex: 1 }}><Button title="Invite a purchaser" kind="outline" onPress={() => invite.mutate("purchaser")} /></View>
      </Row>
      {(q.data ?? []).map((m) => (
        <Section key={m.id} title={m.name}>
          <Card>
            <P muted small>{m.email}</P>
            <Choice value={m.role} onChange={(role) => upd.mutate({ id: m.id, b: { role } })} options={[{ value: "owner", label: "Owner / manager" }, { value: "purchaser", label: "Purchaser" }, { value: "operator", label: "Operator" }]} />
            {TOGGLES.map((t) => (
              <Row key={t.key} style={{ justifyContent: "space-between" }}>
                <Text>{t.label}</Text>
                <Switch value={Boolean(m[t.key])} onValueChange={(v) => upd.mutate({ id: m.id, b: { [t.key]: v } })} trackColor={{ true: C.green }} />
              </Row>
            ))}
          </Card>
        </Section>
      ))}
      <P muted small>Operators see no prices unless you turn it on. Start / stop printing is off for operators by default.</P>
    </Screen>
  );
}
