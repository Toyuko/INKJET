/**
 * v3.3 terms gate (decision 113): when the API answers 428 terms_required, show the outstanding terms and record
 * acceptance (name + version + device). The API is the real check; this only collects the acceptance.
 */
import { useState } from "react";
import { Modal, Platform, ScrollView, Text, View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { C, S } from "@/lib/theme";
import { Button, ErrorNote, Field, P } from "@/components/ui";

export function TermsGate({ set, visible, onAccepted, onClose }: { set: string; visible: boolean; onAccepted: () => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const terms = useQuery({ queryKey: ["v33-terms"], queryFn: () => api.v33.terms(), enabled: visible });
  const current = terms.data?.terms.find((x) => x.set === set);
  const accept = useMutation({
    mutationFn: () => api.v33.acceptTerms({ set, version: current!.version, name: name.trim(), device: `${Platform.OS} app` }),
    onSuccess: onAccepted,
  });
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, padding: S.lg, gap: S.md, backgroundColor: C.bg }}>
        <Text accessibilityRole="header" style={{ fontWeight: "800", fontSize: 20 }}>{current?.label ?? "Terms"}</Text>
        {terms.isLoading ? <P muted>Loading…</P> : null}
        {!terms.isLoading && !current ? <P muted>These terms aren't published yet. Please try again later or call us on 0402 028 140.</P> : null}
        {current ? (
          <>
            <P muted small>Version {current.version}</P>
            <ScrollView style={{ flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: S.md }}>
              <Text style={{ lineHeight: 21 }}>{current.text}</Text>
            </ScrollView>
            <Field label="Your full name" value={name} onChangeText={setName} autoComplete="name" accessibilityLabel="Your full name to accept the terms" />
            <ErrorNote error={accept.error} />
            <Button title="I accept" disabled={name.trim().length < 2} loading={accept.isPending} onPress={() => accept.mutate()} />
          </>
        ) : null}
        <Button title="Not now" kind="ghost" onPress={onClose} />
      </View>
    </Modal>
  );
}
