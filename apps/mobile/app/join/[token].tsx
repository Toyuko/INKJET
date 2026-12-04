/** Invite link (https://app.inkjetprint.com.au/join/<token> or inkjetprint://join/<token>) — join the business. */
import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api, authClient, queryClient } from "@/lib/api";
import { Loading } from "@/components/ui";

export default function Join() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const session = authClient.useSession();
  useEffect(() => {
    if (session.isPending) return;
    if (!session.data) {
      router.replace({ pathname: "/(auth)/sign-up", params: { invite: token } });
      return;
    }
    void api.onboarding.join(token).then(() => queryClient.invalidateQueries()).finally(() => router.replace("/(tabs)"));
  }, [session.isPending, session.data]);
  return <Loading />;
}
