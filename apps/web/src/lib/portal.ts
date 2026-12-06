"use client";
/** Shared signed-in state for the customer and agent portals. Server-side auth is enforced by the API; this only drives UX. */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { can, type Capability } from "@ijp/shared";
import { ApiError, api, setBusinessId } from "@/lib/api";

/** Same money rule as the account dashboard: owner, purchaser, distributor, agent, or an explicit price permission. */
export function mayPricePermission(role: string | undefined, pricePermission: boolean | undefined): boolean {
  return role === "owner" || role === "purchaser" || role === "distributor" || role === "agent" || Boolean(pricePermission);
}

export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

/** Current user + business. Redirects to sign-in on 401/403 when `next` is given. */
export function useMe(next?: string) {
  const router = useRouter();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me.get() });
  // Set synchronously so child queries in the same render pass carry x-business-id.
  if (me.data?.business) setBusinessId(me.data.business.id);

  useEffect(() => {
    if (!next) return;
    if (me.isError && isAuthError(me.error)) router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
    // `null` from /v1/me means no session.
    if (me.isSuccess && me.data === null) router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
  }, [me.isError, me.isSuccess, me.data, me.error, next, router]);

  const data = me.data ?? undefined;
  const ready = Boolean(data?.business?.approved);
  const canSeeMoney = Boolean(data?.member && mayPricePermission(data.member.role, data.member.settings.pricePermission));
  const isOwner = data?.member?.role === "owner";
  const isAgent = data?.business?.type === "agent" || data?.member?.role === "agent";
  /** UI hint only — the API enforces every capability. */
  const allow = (cap: Capability) =>
    Boolean(data?.member && data.business && can({ role: data.member.role, approved: data.business.approved, businessId: data.business.id, settings: data.member.settings }, cap));
  return { me, data, ready, canSeeMoney, isOwner, isAgent, allow };
}
