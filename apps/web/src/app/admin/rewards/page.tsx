"use client";
/** Reward and limit settings. Validated on the server (e.g. loyalty threshold 12–20). Admin only. */
import { useEffect, useState } from "react";
import { DEFAULT_REWARD_SETTINGS, type RewardSettings } from "@ijp/shared";
import { admin, useAdmin, useAdminAction } from "@/lib/admin";
import { Card, Field, Head, Problem } from "@/components/ui";

const FIELDS: { k: keyof RewardSettings; label: string; kind: "pct" | "num" | "cents" }[] = [
  { k: "videoInkPercent", label: "Video reward — next ink order", kind: "pct" },
  { k: "videoInkHighQualityPercent", label: "Video reward — next ink order, high-quality video", kind: "pct" },
  { k: "videoCartridgePercent", label: "Video reward — one cartridge", kind: "pct" },
  { k: "videoPrinterPercent", label: "Video reward — printer", kind: "pct" },
  { k: "videoInkValidDays", label: "Ink voucher valid (days)", kind: "num" },
  { k: "videoPrinterValidMonths", label: "Printer voucher valid (months)", kind: "num" },
  { k: "videoPerPrinterPerQuarter", label: "Video rewards per printer per quarter", kind: "num" },
  { k: "videoPerBusinessPerYear", label: "Video rewards per business per year", kind: "num" },
  { k: "loyaltyThreshold", label: "Loyalty — cartridges to earn a printer voucher (12–20)", kind: "num" },
  { k: "loyaltyPercent", label: "Loyalty — printer voucher", kind: "pct" },
  { k: "loyaltyValidMonths", label: "Loyalty voucher valid (months)", kind: "num" },
  { k: "xlCartridgeWeight", label: "XL bulk ink cartridge counts as", kind: "num" },
  { k: "referralCreditCents", label: "Referral credit ($)", kind: "cents" },
  { k: "referralValidMonths", label: "Referral credit valid (months)", kind: "num" },
  { k: "agentCommissionRate", label: "Default agent commission", kind: "pct" },
  { k: "leadProtectionDays", label: "Agent lead protection (days)", kind: "num" },
  { k: "commissionHoldDays", label: "Commission held after payment (days)", kind: "num" },
  { k: "autoQuoteLimitCents", label: "Auto-quote limit ($ ex GST) — above goes to review", kind: "cents" },
  { k: "cardLimitCents", label: "Default card limit per order ($)", kind: "cents" },
  { k: "marketingPushesPerWeek", label: "Marketing pushes per customer per week", kind: "num" },
  { k: "quoteRateLimitPerDay", label: "Quote requests per business per day", kind: "num" },
];

export default function RewardsPage() {
  const q = useAdmin<Partial<RewardSettings> | null>("/settings/rewards");
  const [s, setS] = useState<RewardSettings>(DEFAULT_REWARD_SETTINGS);
  useEffect(() => {
    if (q.isSuccess) setS({ ...DEFAULT_REWARD_SETTINGS, ...(q.data ?? {}) });
  }, [q.isSuccess, q.data]);
  const save = useAdminAction(() => admin.put("/settings/rewards", s));
  return (
    <>
      <Head title="Rewards & limits" sub="No discounts on ink or cartridges, except a video reward. Referral credit is never used on consumables.">
        <button className="btn primary" disabled={save.isPending} onClick={() => save.mutate(undefined)}>Save</button>
      </Head>
      <Problem error={q.error ?? save.error} />
      {save.isSuccess && <div className="note" style={{ marginBottom: 12 }}>Saved.</div>}
      <Card>
        <div className="grid3">
          {FIELDS.map((f) => (
            <Field key={f.k} label={f.label}>
              <input
                type="number"
                step={f.kind === "num" ? 1 : 0.01}
                value={f.kind === "pct" ? Math.round(s[f.k] * 100) : f.kind === "cents" ? s[f.k] / 100 : s[f.k]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setS({ ...s, [f.k]: f.kind === "pct" ? v / 100 : f.kind === "cents" ? Math.round(v * 100) : v });
                }}
              />
            </Field>
          ))}
        </div>
        <p className="small muted">Percentages in whole numbers (15 = 15%). One video reward per video: 15–20% off the next ink order, or 30% off one cartridge, or 25% off a printer.</p>
      </Card>
    </>
  );
}
