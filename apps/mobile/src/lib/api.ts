/** API client + Better Auth (Expo) for the mobile app. */
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import { twoFactorClient } from "better-auth/client/plugins";
import { QueryClient } from "@tanstack/react-query";
import { BRAND } from "@ijp/shared";
import { createClient } from "@ijp/api-client";

export const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string) ?? "http://localhost:8787";
export const WEB_URL: string = (Constants.expoConfig?.extra?.webUrl as string) ?? BRAND.appUrl;
export const SIGN_UP_URL: string = BRAND.signUpUrl;

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [expoClient({ scheme: "inkjetprint", storagePrefix: "ijp", storage: SecureStore }), twoFactorClient()],
});

let currentBusinessId: string | null = null;
export const setBusinessId = (id: string | null) => {
  currentBusinessId = id;
};

export const api = createClient({
  baseUrl: API_URL,
  headers: async (): Promise<Record<string, string>> => {
    const cookie = await authClient.getCookie();
    return cookie ? { cookie } : {};
  },
  businessId: () => currentBusinessId,
});

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 }, mutations: { retry: 0 } },
});
