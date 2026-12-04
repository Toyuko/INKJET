import { useState } from "react";
import { Image } from "expo-image";
import { router } from "expo-router";
import { authClient, queryClient } from "@/lib/api";
import { Button, ErrorNote, Field, P, Screen } from "@/components/ui";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function go() {
    setBusy(true);
    setError(null);
    const r = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (r.error) return setError(new Error(r.error.message ?? "Couldn't sign in"));
    await queryClient.invalidateQueries();
    router.replace("/(tabs)");
  }
  return (
    <Screen dark>
      <Image source={require("../../assets/logo-dark.png")} style={{ width: 220, height: 84, alignSelf: "center", marginVertical: 24 }} contentFit="contain" />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" style={{ backgroundColor: "#fff" }} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      <ErrorNote error={error} />
      <Button title="Sign in" onPress={go} loading={busy} disabled={!email || !password} />
      <Button title="New here? Request access" kind="outline" onPress={() => router.push("/(auth)/sign-up")} />
      <Button title="Forgot password" kind="ghost" onPress={async () => { await authClient.requestPasswordReset({ email, redirectTo: "inkjetprint://reset" }); }} />
      <P muted small style={{ color: "#aaa", textAlign: "center" }}>Support any time: 0402 028 140</P>
    </Screen>
  );
}
