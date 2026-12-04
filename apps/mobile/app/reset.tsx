/** Password reset deep link: inkjetprint://reset?token=… from the forgot-password email. */
import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { authClient } from "@/lib/api";
import { Button, ErrorNote, Field, P, Screen } from "@/components/ui";

export default function ResetPassword() {
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === "string" ? params.token : Array.isArray(params.token) ? params.token[0] : "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit() {
    if (!token) {
      setError(new Error("Open the reset link from your email to continue."));
      return;
    }
    if (password.length < 10) {
      setError(new Error("Use at least 10 characters."));
      return;
    }
    if (password !== confirm) {
      setError(new Error("Those passwords don't match."));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await authClient.resetPassword({ newPassword: password, token });
      if (r.error) throw new Error(r.error.message ?? "Couldn't reset your password");
      Alert.alert("Password updated", "Sign in with your new password.");
      router.replace("/(auth)/sign-in");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Choose a new password</Text>
      {!token ? <P muted>Open the link in the reset email we sent you. This screen needs that token.</P> : null}
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 10 characters." />
      <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry />
      <ErrorNote error={error} />
      <Button title="Update password" onPress={submit} loading={busy} disabled={!token || password.length < 10 || password !== confirm} />
      <Button title="Back to sign in" kind="ghost" onPress={() => router.replace("/(auth)/sign-in")} />
    </Screen>
  );
}
