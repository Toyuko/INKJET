"use client";
/**
 * Product-page quote action. Public visitors (and anyone the API doesn't recognise) keep the sign-in CTA.
 * Approved customers can request a quote or, for price-on-request printers, "Get my price".
 * No price is ever rendered here — the quote itself carries it, in the account portal.
 */
import Link from "next/link";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/portal";
import { Problem } from "@/components/ui";

export function RequestQuoteButton({ productId, priceDisplayMode, live }: { productId: string; priceDisplayMode: string; live: boolean }) {
  const { data, me, allow } = useMe();
  const [qty, setQty] = useState(1);

  const priceOnRequest = priceDisplayMode === "price_on_request";
  const instant = priceOnRequest && allow("get_my_price");

  const send = useMutation({
    mutationFn: async () => {
      if (instant) return api.quotes.getMyPrice(productId);
      return api.quotes.request({ source: "catalogue", items: [{ productId, qty }] });
    },
  });

  const publicCta = <Link className="btn" href="/sign-in?next=/account">Sign in for quote / price</Link>;

  // Not signed in (null), still loading, or the API isn't reachable: public CTA only.
  if (me.isLoading || me.isError || !data) return publicCta;
  // The catalogue is the offline seed (ids aren't real product ids) — can't request against it.
  if (!live) return <Link className="btn" href="/account">Your account</Link>;
  if (!data.business) return <Link className="btn" href="/account">Add your business to request quotes</Link>;
  if (!data.business.approved) return <Link className="btn" href="/account">Account awaiting approval</Link>;
  if (allow("agent_leads")) return <Link className="btn" href="/agent/portal">Agent portal</Link>;
  if (!data.user.emailVerified) return <Link className="btn" href="/verify-email">Verify your email to request quotes</Link>;

  if (send.isSuccess) {
    return (
      <div className="note" style={{ flexBasis: "100%" }}>
        <b>{instant ? "Your price request" : "Quote request"} {send.data.requestNo} is in.</b>{" "}
        {send.data.route === "auto" ? "Your quote is being prepared and will be emailed from Xero." : "We'll check it and send your quote today."}{" "}
        <Link href="/account/quotes">View your quotes</Link>
      </div>
    );
  }

  return (
    <>
      {!instant && (
        <label className="row small muted" style={{ gap: 6 }}>
          Qty
          <input
            type="number"
            min={1}
            max={999}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1))))}
            style={{ width: 70, border: "1px solid var(--line)", borderRadius: 8, padding: "7px 8px" }}
          />
        </label>
      )}
      <button className="btn primary" disabled={send.isPending} onClick={() => send.mutate()}>
        {send.isPending ? "Sending…" : instant ? "Get my price" : "Request a quote"}
      </button>
      <div style={{ flexBasis: "100%" }}><Problem error={send.error} /></div>
    </>
  );
}
