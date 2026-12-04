"use client";
/** Browser-side API client. Same-origin (/v1 is rewritten to the API), so cookies just work. */
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";
import { QueryClient } from "@tanstack/react-query";
import { ApiError, createClient } from "@ijp/api-client";

export { ApiError };

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

let businessId: string | null = null;
export const setBusinessId = (id: string | null) => {
  businessId = id;
};

export const api = createClient({ baseUrl: "", credentials: "same-origin", businessId: () => businessId });

export const makeQueryClient = () => new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 1, refetchOnWindowFocus: false }, mutations: { retry: 0 } } });
