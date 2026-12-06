import { useState } from "react";
import { Alert } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { api, authClient, queryClient } from "@/lib/api";
import { Button, ErrorNote, Field, P, Screen } from "@/components/ui";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function go() {
    setBusy(true);
    setError(null);
    const trimmed = email.trim().toLowerCase();
    const r = await authClient.signIn.email({ email: trimmed, password });
    setBusy(false);
    if (r.error) return setError(new Error(r.error.message ?? "Couldn't sign in"));
    await queryClient.invalidateQueries();
    try {
      const me = await api.me.get();
      if (me && !me.user.emailVerified) {
        router.replace({ pathname: "/(auth)/verify-email", params: { email: trimmed } });
        return;
      }
      if (me && me.user.emailVerified && !me.business) {
        router.replace("/account/add-business");
        return;
      }
    } catch {
      /* session may still settle — land on tabs */
    }
    router.replace("/(tabs)");
  }

  async function forgot() {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError(new Error("Enter your email first, then tap Forgot password."));
      return;
    }
    setResetBusy(true);
    setError(null);
    try {
      const r = await authClient.requestPasswordReset({ email: trimmed, redirectTo: "inkjetprint://reset" });
      if (r.error) throw new Error(r.error.message ?? "Couldn't send the reset email");
      Alert.alert("Check your email", "We sent a link to reset your password. Open it on this phone to continue.");
    } catch (e) {
      setError(e);
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <Screen dark keyboard>
      <Image source={require("../../assets/logo-dark.png")} style={{ width: 220, height: 84, alignSelf: "center", marginVertical: 24 }} contentFit="contain" />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" style={{ backgroundColor: "#fff" }} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      <ErrorNote error={error} />
      <Button title="Sign in" onPress={go} loading={busy} disabled={!email || !password} />
      <Button title="New here? Request access" kind="outline" onPress={() => router.push("/(auth)/sign-up")} />
      <Button title="Forgot password" kind="ghost" onPress={forgot} loading={resetBusy} />
      <P muted small style={{ color: "#aaa", textAlign: "center" }}>Support any time: 0402 028 140</P>
    </Screen>
  );
}
