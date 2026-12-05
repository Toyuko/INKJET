/** After sign-up: resend verification and finish pending business/invite once emailVerified. */
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api, authClient, queryClient } from "@/lib/api";
import { clearPendingOnboarding, loadPendingOnboarding } from "@/lib/pending-onboarding";
import { Button, ErrorNote, P, Screen } from "@/components/ui";

export default function VerifyEmail() {
  const params = useLocalSearchParams<{ email?: string }>();
  const session = authClient.useSession();
  const email = (params.email as string | undefined) ?? session.data?.user.email ?? "";
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState("Check your inbox for the INKJETPRINT verification link.");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const finishPending = useCallback(async () => {
    const pending = await loadPendingOnboarding();
    if (!pending) return { done: true as const, agent: false };
    if (pending.kind === "invite") {
      await api.onboarding.join(pending.token);
      await clearPendingOnboarding();
      return { done: true as const, agent: false };
    }
    await api.onboarding.business(pending.payload);
    await clearPendingOnboarding();
    return { done: true as const, agent: pending.payload.type === "agent" };
  }, []);

  async function refreshAndContinue() {
    setBusy(true);
    setError(null);
    try {
      await authClient.getSession();
      await queryClient.invalidateQueries();
      const me = await api.me.get();
      if (!me?.user.emailVerified) {
        setStatus("Not verified yet. Open the link in your email, then tap I've verified.");
        return;
      }
      if (!me.business) {
        const r = await finishPending();
        await queryClient.invalidateQueries();
        Alert.alert("Email verified", r.agent ? "Finish the agent application next." : "We'll approve your business shortly.");
        router.replace(r.agent ? "/agent/apply" : "/(tabs)");
        return;
      }
      Alert.alert("Email verified", "You're all set.");
      router.replace("/(tabs)");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!email.trim() || cooldown > 0) return;
    setBusy(true);
    setError(null);
    try {
      const r = await authClient.sendVerificationEmail({
        email: email.trim().toLowerCase(),
        callbackURL: "inkjetprint://verify-email",
      });
      if (r.error) throw new Error(r.error.message ?? "Couldn't resend");
      setCooldown(60);
      setStatus("Another verification email is on the way.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <P style={{ fontSize: 22, fontWeight: "800" }}>Verify your email</P>
      <P muted>{status}</P>
      {email ? <P small>Sent to {email}</P> : null}
      <ErrorNote error={error} />
      <Button title="I've verified — continue" onPress={refreshAndContinue} loading={busy} />
      <Button title={cooldown > 0 ? `Resend in ${cooldown}s` : "Resend verification email"} kind="outline" onPress={resend} disabled={!email || cooldown > 0} loading={busy} />
      <Button title="Back to sign in" kind="ghost" onPress={() => router.replace("/(auth)/sign-in")} />
    </Screen>
  );
}
