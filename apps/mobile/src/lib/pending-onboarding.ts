/**
 * Holds business onboarding fields until email is verified.
 * requireEmailVerification blocks POST /v1/onboarding/business until then.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "ijp.pendingOnboarding.v1";

export type PendingOnboarding =
  | { kind: "business"; payload: {
      abn: string;
      name: string;
      type: "customer" | "agent";
      mobile?: string;
      position?: string;
      state?: string;
      referralCode?: string;
      marketingOptIn?: boolean;
      site?: { name: string; postcode: string; state?: string };
    } }
  | { kind: "invite"; token: string };

export async function savePendingOnboarding(data: PendingOnboarding): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(data));
}

export async function loadPendingOnboarding(): Promise<PendingOnboarding | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingOnboarding;
  } catch {
    return null;
  }
}

export async function clearPendingOnboarding(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
