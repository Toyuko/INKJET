/**
 * Roles and permissions — plan section 04 and the "Roles & Access" tab.
 * Every check here is ALSO enforced on the server. The apps only use it to hide buttons.
 */

export const ROLES = [
  "public",
  "awaiting_approval",
  "operator",
  "owner",
  "purchaser",
  "agent",
  "distributor",
  "staff",
  "admin",
] as const;
export type Role = (typeof ROLES)[number];

/** Per-user switches the business owner controls (plan 08.1). */
export interface MemberSettings {
  pricePermission: boolean;
  canPay: boolean;
  payLimitCents: number | null;
  canApproveRequests: boolean;
  /** Printer Console: start / stop printing (decision 40). Off for operators by default. */
  canControlPrinters: boolean;
}

export interface Actor {
  role: Role;
  approved: boolean;
  businessId: string | null;
  settings: MemberSettings;
  /** Customer has allowed INKJETPRINT support to see printer status (v3). */
  businessSharesPrinterStatus?: boolean;
}

export const DEFAULT_SETTINGS: Record<Role, MemberSettings> = {
  public: { pricePermission: false, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
  awaiting_approval: { pricePermission: false, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
  operator: { pricePermission: false, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
  owner: { pricePermission: true, canPay: true, payLimitCents: null, canApproveRequests: true, canControlPrinters: true },
  purchaser: { pricePermission: true, canPay: true, payLimitCents: 200_000, canApproveRequests: true, canControlPrinters: false },
  agent: { pricePermission: true, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
  distributor: { pricePermission: true, canPay: true, payLimitCents: null, canApproveRequests: true, canControlPrinters: true },
  staff: { pricePermission: true, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
  admin: { pricePermission: true, canPay: false, payLimitCents: null, canApproveRequests: false, canControlPrinters: false },
};

export type Capability =
  | "see_prices"
  | "get_my_price"
  | "request_quote"
  | "accept_and_pay"
  | "manage_saved_cards"
  | "register_printer"
  | "team_requests"
  | "console_view"
  | "console_control"
  | "customer_downloads"
  | "firmware_software"
  | "agent_library"
  | "internal_files"
  | "upload_video"
  | "choose_reward"
  | "agent_leads"
  | "campaigns_draft"
  | "campaigns_send"
  | "settings_pricing_rewards"
  | "admin_portal"
  | "manage_users";

const isCustomerManager = (r: Role) => r === "owner" || r === "purchaser";

export function can(actor: Actor, cap: Capability): boolean {
  const { role, approved, settings } = actor;
  if (role === "admin") return cap !== "upload_video" && cap !== "team_requests" && cap !== "accept_and_pay";
  if (role === "staff") {
    return [
      "see_prices",
      "customer_downloads",
      "firmware_software",
      "agent_library",
      "internal_files",
      "campaigns_draft",
      "admin_portal",
      "register_printer",
    ].includes(cap) || (cap === "console_view" && actor.businessSharesPrinterStatus === true);
  }
  if (!approved || role === "public" || role === "awaiting_approval") {
    return cap === "request_quote" || cap === "customer_downloads";
  }
  switch (cap) {
    case "see_prices":
      return role === "owner" || role === "agent" || role === "distributor" || settings.pricePermission;
    case "get_my_price":
      return role === "owner" || role === "distributor" || role === "agent" || (role === "purchaser" && settings.pricePermission);
    case "request_quote":
      return true;
    case "accept_and_pay":
      return (isCustomerManager(role) || role === "distributor") && settings.canPay;
    case "manage_saved_cards":
      return role === "owner" || role === "distributor" || (role === "purchaser" && settings.canPay);
    case "register_printer":
      return role !== "agent";
    case "team_requests":
      return role === "operator" || isCustomerManager(role) || role === "distributor";
    case "console_view":
      return role === "operator" || isCustomerManager(role) || role === "distributor";
    case "console_control":
      return (role === "owner" || role === "distributor" || role === "operator" || role === "purchaser") && settings.canControlPrinters;
    case "customer_downloads":
      return true;
    case "firmware_software":
      return true; // still limited per file to registered models — see downloads access rules
    case "agent_library":
      return role === "agent" || role === "distributor";
    case "internal_files":
      return false;
    case "upload_video":
      return role === "operator" || isCustomerManager(role);
    case "choose_reward":
      return isCustomerManager(role);
    case "agent_leads":
      return role === "agent" || role === "distributor";
    case "manage_users":
      return role === "owner";
    default:
      return false;
  }
}

/** Operators see prices only when the owner turns it on (decision 24). */
export function effectivePricePermission(role: Role, settings: MemberSettings): boolean {
  if (role === "operator") return settings.pricePermission;
  return DEFAULT_SETTINGS[role].pricePermission || settings.pricePermission;
}
