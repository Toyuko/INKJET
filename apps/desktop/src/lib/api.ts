/**
 * API client for the desktop app. Signs in with Better Auth's bearer plugin: the session token comes back in
 * the `set-auth-token` header and is kept in the OS keychain (never in localStorage).
 */
import { QueryClient } from "@tanstack/react-query";
import { BRAND } from "@ijp/shared";
import { createClient } from "@ijp/api-client";
import { native, inTauri } from "./tauri";

export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
/** Public website (sign-up, account, manuals). Staging/default: Vercel. */
export const WEB_URL: string = import.meta.env.VITE_WEB_URL ?? BRAND.appUrl;
/** Account creation on the website (Better Auth sign-up). */
export const SIGN_UP_URL: string = import.meta.env.VITE_SIGN_UP_URL ?? BRAND.signUpUrl;
export const APP_VERSION = "3.1.0";

const TOKEN_KEY = "session-token";
let token: string | null = null;
let businessId: string | null = null;

export async function loadSession(): Promise<boolean> {
  if (!inTauri) {
    token = null;
    return false;
  }
  try {
    token = await Promise.race([
      native.secretGet(TOKEN_KEY).catch(() => null),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2000)),
    ]);
  } catch {
    token = null;
  }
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
  if (!t) return;
  token = t;
  if (!inTauri) return;
  try {
    await Promise.race([
      native.secretSet(TOKEN_KEY, t),
      new Promise((_, reject) => window.setTimeout(() => reject(new Error("Keychain timed out")), 3000)),
    ]);
  } catch {
    // Session still works in-memory for this run; keychain persistence can retry later.
  }
}

const authHeaders = (): Record<string, string> => ({
  "content-type": "application/json",
  accept: "application/json",
});

export type SignInResult = { ok: true } | { ok: false; twoFactor: true } | { ok: false; error: string };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const res = await fetch(`${API_URL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json?.message ?? "Email or password is wrong." };
    await keepToken(res);
    if (!token) return { ok: false, error: "Signed in, but the session token was blocked. Check API CORS exposeHeaders for set-auth-token." };
    if (json?.twoFactorRedirect) return { ok: false, twoFactor: true };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't reach the API. Is it running on localhost:8787?" };
  }
}

export async function verifyTotp(code: string): Promise<SignInResult> {
  try {
    const res = await fetch(`${API_URL}/api/auth/two-factor/verify-totp`, {
      method: "POST",
      headers: { ...authHeaders(), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ code, trustDevice: true }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json?.message ?? "That code didn't work." };
    await keepToken(res);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't reach the API." };
  }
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
