/**
 * API client for the desktop app. Signs in with Better Auth's bearer plugin: the session token comes back in
 * the `set-auth-token` header and is kept in the OS keychain (never in localStorage).
 */
import { QueryClient } from "@tanstack/react-query";
import { createClient } from "@ijp/api-client";
import { native, inTauri } from "./tauri";

export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
export const WEB_URL: string = import.meta.env.VITE_WEB_URL ?? "https://app.inkjetprint.com.au";
export const APP_VERSION = "3.0.0";

const TOKEN_KEY = "session-token";
let token: string | null = null;
let businessId: string | null = null;

export async function loadSession(): Promise<boolean> {
  token = inTauri ? await native.secretGet(TOKEN_KEY).catch(() => null) : null;
  return !!token;
}

export const setBusinessId = (id: string | null) => {
  businessId = id;
};

export const api = createClient({
  baseUrl: API_URL,
  headers: (): Record<string, string> => (token ? { authorization: `Bearer ${token}` } : {}),
  businessId: () => businessId,
});

async function keepToken(res: Response) {
  const t = res.headers.get("set-auth-token");
  if (t) {
    token = t;
    if (inTauri) await native.secretSet(TOKEN_KEY, t);
  }
}

export type SignInResult = { ok: true } | { ok: false; twoFactor: true } | { ok: false; error: string };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const res = await fetch(`${API_URL}/api/auth/sign-in/email`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json?.message ?? "Email or password is wrong." };
  await keepToken(res);
  if (json?.twoFactorRedirect) return { ok: false, twoFactor: true };
  return { ok: true };
}

export async function verifyTotp(code: string): Promise<SignInResult> {
  const res = await fetch(`${API_URL}/api/auth/two-factor/verify-totp`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ code, trustDevice: true }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: json?.message ?? "That code didn't work." };
  await keepToken(res);
  return { ok: true };
}

export async function signOut() {
  try {
    await fetch(`${API_URL}/api/auth/sign-out`, { method: "POST", headers: token ? { authorization: `Bearer ${token}` } : {} });
  } finally {
    token = null;
    if (inTauri) await native.secretDelete(TOKEN_KEY);
    queryClient.clear();
  }
}

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 }, mutations: { retry: 0 } } });
