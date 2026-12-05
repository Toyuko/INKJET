/** ABN Lookup (Australian Business Register JSON web service). Free with a registered GUID. */
import { isValidAbn } from "@ijp/shared";
import { env } from "../env";

export interface AbnResult {
  abn: string;
  active: boolean;
  entityName: string;
  entityType: string;
  gstRegistered: boolean;
  businessNames: string[];
  state: string | null;
  postcode: string | null;
}

export class AbrNotConfiguredError extends Error {
  constructor() {
    super("ABR_GUID not configured");
    this.name = "AbrNotConfiguredError";
  }
}

export function abrConfigured(): boolean {
  return Boolean(env.ABR_GUID?.trim());
}

export async function lookupAbn(abn: string): Promise<AbnResult | null> {
  const clean = abn.replace(/\s/g, "");
  if (!isValidAbn(clean)) return null;
  if (!abrConfigured()) throw new AbrNotConfiguredError();
  const res = await fetch(`https://abr.business.gov.au/json/AbnDetails.aspx?abn=${clean}&guid=${env.ABR_GUID}&callback=cb`);
  const text = await res.text();
  const json = JSON.parse(text.replace(/^cb\(/, "").replace(/\);?\s*$/, "")) as {
    Abn: string; AbnStatus: string; EntityName: string; EntityTypeName: string; Gst: string | null; BusinessName: string[]; AddressState: string; AddressPostcode: string; Message: string;
  };
  if (!json.Abn) return null;
  return {
    abn: json.Abn,
    active: json.AbnStatus === "Active",
    entityName: json.EntityName,
    entityType: json.EntityTypeName,
    gstRegistered: Boolean(json.Gst),
    businessNames: json.BusinessName ?? [],
    state: json.AddressState || null,
    postcode: json.AddressPostcode || null,
  };
}
