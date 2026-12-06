/** Small UI kit — black, white and INKJETPRINT green. Big tap targets for gloves on the factory floor. */
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatAud, type PriceView } from "@ijp/shared";
import { C, F, R, S } from "../lib/theme";

export function Screen({
  children,
  scroll = true,
  padded = true,
  dark = false,
  refreshing,
  onRefresh,
  keyboard = false,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  dark?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboard?: boolean;
}) {
  const body = <View style={[padded && { padding: S.lg }, { gap: S.md }]}>{children}</View>;
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: S.xxl }}
      refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={C.green} colors={[C.green]} /> : undefined}
    >
      {body}
    </ScrollView>
  ) : (
    body
  );
  const wrapped = keyboard ? (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {content}
    </KeyboardAvoidingView>
  ) : (
    content
  );
  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: dark ? C.dark : C.bgAlt }}>
      {wrapped}
    </SafeAreaView>
  );
}

export function H1({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <Text style={[st.h1, light && { color: "#fff" }]}>{children}</Text>;
}
export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={st.h2}>{children}</Text>;
}
export function P({ children, muted, small, style }: { children: React.ReactNode; muted?: boolean; small?: boolean; style?: object }) {
  return <Text style={[st.p, muted && { color: C.muted }, small && { fontSize: F.small }, style]}>{children}</Text>;
}

export function Card({ children, onPress, style, accent }: { children: React.ReactNode; onPress?: () => void; style?: ViewStyle; accent?: string }) {
  const inner = <View style={[st.card, accent ? { borderLeftWidth: 4, borderLeftColor: accent } : null, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>{inner}</Pressable> : inner;
}

export function Button({ title, onPress, kind = "primary", disabled, loading, icon }: { title: string; onPress?: () => void; kind?: "primary" | "dark" | "outline" | "danger" | "ghost"; disabled?: boolean; loading?: boolean; icon?: string }) {
  const bg = { primary: C.green, dark: C.dark, outline: "#fff", danger: C.alarm, ghost: "transparent" }[kind];
  const fg = kind === "outline" || kind === "ghost" ? C.text : "#fff";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [st.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, kind === "outline" && { borderWidth: 1.5, borderColor: C.dark }]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[st.btnText, { color: fg }]}>{icon ? `${icon}  ` : ""}{title}</Text>}
    </Pressable>
  );
}

export function Row({ children, gap = S.sm, style }: { children: React.ReactNode; gap?: number; style?: ViewStyle }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}

export function Pill({ label, colour = C.dark, light }: { label: string; colour?: string; light?: boolean }) {
  return (
    <View style={[st.pill, { backgroundColor: light ? "#fff" : colour, borderColor: colour }]}>
      <Text style={[st.pillText, { color: light ? colour : "#fff" }]}>{label}</Text>
    </View>
  );
}

export function Field(props: TextInputProps & { label: string; hint?: string }) {
  const { label, hint, style, ...rest } = props;
  return (
    <View style={{ gap: 4 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput placeholderTextColor={C.faint} style={[st.input, rest.multiline && { minHeight: 96, textAlignVertical: "top" }, style]} {...rest} />
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Choice<T extends string>({ value, options, onChange }: { value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: S.sm }}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[st.choice, value === o.value && { backgroundColor: C.dark, borderColor: C.dark }]}>
          <Text style={[st.choiceText, value === o.value && { color: "#fff" }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Progress({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.max(0, Math.min(1, value / max));
  return (
    <View style={{ gap: 6 }}>
      <View style={st.track}>
        <View style={[st.fill, { width: `${pct * 100}%` }]} />
      </View>
      {label ? <Text style={st.hint}>{label}</Text> : null}
    </View>
  );
}

export function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ gap: S.sm, marginTop: S.sm }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={st.section}>{title.toUpperCase()}</Text>
        {action}
      </Row>
      {children}
    </View>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: S.xl }}>
      <H2>{title}</H2>
      {body ? <P muted style={{ textAlign: "center" }}>{body}</P> : null}
      {action}
    </Card>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: S.xl, alignItems: "center", gap: S.sm }}>
      <ActivityIndicator color={C.green} size="large" />
      {label ? <P muted small>{label}</P> : null}
    </View>
  );
}

export function Skeleton({ height = 72, style }: { height?: number; style?: ViewStyle }) {
  return <View style={[{ height, borderRadius: R.md, backgroundColor: C.border, opacity: 0.7 }, style]} />;
}

export function Banner({ tone = "info", title, body, action }: { tone?: "info" | "success" | "warn" | "error"; title: string; body?: string; action?: React.ReactNode }) {
  const accent = { info: C.green, success: C.greenDark, warn: C.amber, error: C.alarm }[tone];
  return (
    <Card accent={accent}>
      <Text style={{ fontWeight: "800" }}>{title}</Text>
      {body ? <P muted small>{body}</P> : null}
      {action}
    </Card>
  );
}

/** Lightweight in-screen confirmation (no native Alert dependency). Auto-hides. */
export function Toast({ message, visible, onHide }: { message: string; visible: boolean; onHide?: () => void }) {
  useEffect(() => {
    if (!visible || !onHide) return;
    const t = setTimeout(onHide, 2400);
    return () => clearTimeout(t);
  }, [visible, onHide, message]);
  if (!visible) return null;
  return (
    <View style={st.toast} pointerEvents="none">
      <Text style={st.toastText}>{message}</Text>
    </View>
  );
}

export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  return {
    message,
    show: (m: string) => setMessage(m),
    clear: () => setMessage(null),
    node: <Toast message={message ?? ""} visible={Boolean(message)} onHide={() => setMessage(null)} />,
  };
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Card accent={C.alarm}>
      <P>{(error as Error).message ?? "Something went wrong."}</P>
    </Card>
  );
}

/** Renders exactly what the server allowed — never a number the server didn't send. */
export function PriceTag({ view, onGetMyPrice }: { view: PriceView | undefined; onGetMyPrice?: () => void }) {
  if (!view) return null;
  switch (view.kind) {
    case "none":
      return (
        <P muted small>
          {view.action === "sign_in"
            ? "Sign in to request your account pricing."
            : "Request pricing from your manager."}
        </P>
      );
    case "request_quote":
      return <P muted small>Price on quote — submit a request and we will price it on the server.</P>;
    case "get_my_price":
      return onGetMyPrice ? <Button title="Get my price" onPress={onGetMyPrice} kind="dark" /> : <P small>Price on request</P>;
    case "rrp":
      return <P small>RRP {formatAud(view.rrpCents)} ex GST</P>;
    case "rrp_and_yours":
      return (
        <Row>
          <Text style={{ textDecorationLine: "line-through", color: C.muted }}>{formatAud(view.rrpCents)}</Text>
          <Text style={{ fontWeight: "800", color: C.greenDark }}>Your price {formatAud(view.yourCents)}</Text>
          <Text style={st.hint}>ex GST</Text>
        </Row>
      );
    case "rrp_and_commission":
      return <P small>RRP {formatAud(view.rrpCents)} · {view.commissionCents != null ? `Est. commission ${formatAud(view.commissionCents)}` : view.note}</P>;
    case "rrp_and_buy":
      return <P small>RRP {formatAud(view.rrpCents)} · Buy {formatAud(view.buyCents)}</P>;
  }
}

export const st = StyleSheet.create({
  h1: { fontSize: F.h1, fontWeight: "800", color: C.text, letterSpacing: -0.3 },
  h2: { fontSize: F.h2, fontWeight: "700", color: C.text },
  p: { fontSize: F.body, color: C.text, lineHeight: 21 },
  card: { backgroundColor: C.card, borderRadius: R.md, padding: S.lg, gap: S.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  btn: { minHeight: 52, borderRadius: R.md, paddingHorizontal: S.lg, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: F.body, fontWeight: "700" },
  pill: { borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, alignSelf: "flex-start" },
  pillText: { fontSize: F.tiny, fontWeight: "700", letterSpacing: 0.3 },
  label: { fontSize: F.small, fontWeight: "700", color: C.text },
  input: { minHeight: 48, borderWidth: 1, borderColor: C.border, borderRadius: R.sm, paddingHorizontal: S.md, fontSize: F.body, backgroundColor: "#fff", color: C.text },
  hint: { fontSize: F.small, color: C.muted },
  choice: { borderWidth: 1, borderColor: C.border, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: "#fff" },
  choiceText: { fontSize: F.small, fontWeight: "600", color: C.text },
  track: { height: 10, borderRadius: 5, backgroundColor: C.border, overflow: "hidden" },
  fill: { height: 10, backgroundColor: C.green },
  section: { fontSize: F.tiny, fontWeight: "800", color: C.muted, letterSpacing: 1.2 },
  toast: {
    position: "absolute",
    left: S.lg,
    right: S.lg,
    bottom: S.xxl,
    backgroundColor: C.dark,
    borderRadius: R.md,
    paddingVertical: S.md,
    paddingHorizontal: S.lg,
    borderLeftWidth: 4,
    borderLeftColor: C.green,
  },
  toastText: { color: "#fff", fontWeight: "700", fontSize: F.body, textAlign: "center" },
});
