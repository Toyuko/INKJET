/**
 * Typed client for the INKJETPRINT API — used by the mobile app, the desktop app and the website/admin.
 * Prices only ever come from `prices.get` (server-checked). Catalogue calls never carry a price.
 */
import type {
  CategorySummary, ConsolePrinter, DownloadItem, ErrorCodeEntry, GatewaySummary, Me, NexLinkDecision, PcSpecs, PrinterSnapshot,
  PriceResponse, ProductCard, ProductDetail, QuoteSummary, RewardsSummary, SparePart, TeamRequestSummary, XonnectCheck, XonnectEdition,
} from "@ijp/shared";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export interface AgentAllocation {
  id: string;
  agentBusinessId: string;
  customerBusinessId: string | null;
  abn: string | null;
  businessName: string;
  status: "nominated" | "approved" | "rejected" | "ended" | string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  endedAt: string | null;
}

export interface AgentPin {
  id: string;
  postcode: string;
  source: string;
  expiresAt: string;
  removedAt: string | null;
}

export interface AgentPayout {
  id: string;
  amountCents: number;
  status: "requested" | "approved" | "rejected" | "paid" | string;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
}

export interface AgentCampaign {
  id: string;
  title: string;
  status: "draft" | "submitted" | "approved" | "rejected" | string;
  postcodes: string[];
  quarter: string;
  rewardStatus: "none" | "withheld" | "issued" | string;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AgentEarnings {
  /** Safe ledger rows — the API omits `baseCents` (customer sell price) and invoice totals. */
  entries: { id: string; amountCents: number; rate: string; status: string; payableFrom: string | null; statementMonth: string | null; createdAt: string; quoteId: string | null; orderId: string | null }[];
  payouts: AgentPayout[];
  eligibleCents: number;
  hardwareExampleCents: number;
  minPayoutCents: number;
}

// ---------------------------- v3.3 (no price fields outside the redemption plan) ----------------------------

export interface V33Rewards {
  canSpend: boolean;
  canChoose: boolean;
  wallet: { points: number; pendingPoints: number; valueCents: number; expiringSoon: { points: number; on: string }[]; pointValueCents: number };
  partnerRate: { percent: number; status: "active" | "paused" | "ended" } | null;
  vouchers: { id: string; code: string | null; scopes: string[] | null; percent: number | null; maxCartridges: number | null; maxItems: number | null; expiresAt: string }[];
  choices: { id: string; reward: string; options: { index: number; type: string; label: string }[] }[];
  season: { name: string; endsAt: string } | null;
  offers: { id: string; name: string; shortDescription: string | null; fullTerms: string | null; imageKey: string | null; isFlash: boolean; endsAt: string }[];
  waysToEarn: { key: string; done: number }[];
  referralLink: { code: string; url: string } | null;
  programme: { partnerRatePercent: number; partnerRateActiveWindowMonths: number; qualifiedMaxPerSeason: number; pointsExpiryMonths: number };
}

/** True when the API refused because terms must be accepted first (HTTP 428, code terms_required). */
export function isTermsRequired(e: unknown): boolean {
  return e instanceof ApiError && e.status === 428 && e.code === "terms_required";
}

/** Labels shared by the apps for the v3.3 screens. */
export const WAYS_TO_EARN_LABELS: Record<string, string> = {
  register_printers: "Register your printers",
  add_line_machines: "Add the machine each printer is fitted to",
  refer_business: "Refer a business",
  refer_supplier: "Refer one of your suppliers",
  introduce_seller: "Introduce a seller",
  upload_video: "Upload a video of your printer running",
  list_old_equipment: "List old equipment",
};

export const REFERRAL_STAGE_LABELS: Record<string, string> = {
  submitted: "Sent",
  qualified: "Checked",
  quote_sent: "Quoted",
  first_paid_order: "First order paid",
  agent_approved: "Seller approved",
  agent_paid_sale: "First sale paid",
  rejected: "Not accepted",
};

export interface V33Referral {
  id: string;
  code: string;
  type: "A" | "B" | "C";
  businessName: string;
  stage: string;
  path: string[];
  stageDates: Record<string, string>;
  createdAt: string;
}

export interface V33ReferralInput {
  type: "A" | "B" | "C";
  businessName: string;
  contactName?: string;
  email?: string;
  phone?: string;
  abn?: string;
  note?: string;
  contactConsent: boolean;
  source?: "form" | "my_line" | "my_suppliers";
  supplierId?: string;
}

export interface V33Terms {
  set: string;
  label: string;
  version: string;
  text: string;
  publishedAt: string;
}

export interface V33LineMachine {
  id: string;
  machineType: string;
  brand?: string | null;
  model?: string | null;
  supplierName?: string | null;
  supplierContact?: string | null;
  bracket?: string | null;
  photocell?: string | null;
  encoder?: string | null;
  photoKey?: string | null;
  approved: boolean;
  createdAt: string;
}

export interface V33RedemptionPlan {
  candidates: { rewardId: string; description: string; amountCents: number; stackingGroup: string; preselected: boolean }[];
  applied: { rewardId: string; description: string; amountCents: number; stackingGroup: string }[];
  maxPoints: number;
  pointsValueCents: number;
}

export interface ClientOptions {
  baseUrl: string;
  /** Session headers (mobile: Better Auth Expo cookie; desktop: bearer; web: cookies via credentials). */
  headers?: () => Promise<Record<string, string>> | Record<string, string>;
  businessId?: () => string | null | undefined;
  credentials?: RequestCredentials;
  fetchImpl?: typeof fetch;
}

export function createClient(o: ClientOptions) {
  const f = o.fetchImpl ?? fetch;
  async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const h: Record<string, string> = { accept: "application/json", ...(o.headers ? await o.headers() : {}) };
    if (body !== undefined) h["content-type"] = "application/json";
    const biz = o.businessId?.();
    if (biz) h["x-business-id"] = biz;
    const res = await f(`${o.baseUrl}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), credentials: o.credentials });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(res.status, json?.message ?? `Request failed (${res.status})`, json?.code);
    return json as T;
  }
  const get = <T>(p: string) => req<T>("GET", p);
  const post = <T>(p: string, b?: unknown) => req<T>("POST", p, b ?? {});
  const patch = <T>(p: string, b: unknown) => req<T>("PATCH", p, b);
  const del = <T>(p: string) => req<T>("DELETE", p);
  const qs = (o: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();
    return s ? `?${s}` : "";
  };

  return {
    raw: { get, post, patch, del },
    me: {
      get: () => get<Me | null>("/v1/me"),
      update: (b: { name?: string; mobile?: string; marketingOptIn?: boolean }) => patch("/v1/me", b),
      pushToken: (token: string, platform: "ios" | "android" | "web" | "desktop") => post("/v1/me/push-token", { token, platform }),
      ackCareGuide: () => post("/v1/me/care-guide-ack"),
      deleteAccount: () => del("/v1/me"),
    },
    onboarding: {
      abn: (abn: string) => get<{ abn: string; entityName: string; businessNames: string[]; gstRegistered: boolean; state: string | null; active: boolean }>(`/v1/abn/${abn.replace(/\s/g, "")}`),
      business: (b: { abn: string; name: string; industry?: string; state?: string; mobile?: string; position?: string; type?: "customer" | "agent"; referralCode?: string; marketingOptIn?: boolean; site?: { name: string; address?: string; suburb?: string; state?: string; postcode?: string } }) => post<{ businessId: string }>("/v1/onboarding/business", b),
      join: (token: string) => post<{ businessId: string }>("/v1/onboarding/join", { token }),
    },
    business: {
      sites: () => get<{ id: string; name: string; postcode: string | null; lines: { id: string; name: string }[] }[]>("/v1/business/sites"),
      addSite: (b: { name: string; address?: string; postcode?: string; state?: string }) => post("/v1/business/sites", b),
      addLine: (siteId: string, name: string) => post(`/v1/business/sites/${siteId}/lines`, { name }),
      members: () => get<{ id: string; name: string; email: string; role: string; pricePermission: boolean; canPay: boolean; payLimitCents: number | null; canApproveRequests: boolean; canControlPrinters: boolean }[]>("/v1/business/members"),
      updateMember: (id: string, b: Record<string, unknown>) => patch(`/v1/business/members/${id}`, b),
      invite: (b: { role: "owner" | "purchaser" | "operator"; email?: string; mobile?: string }) => post<{ url: string; deepLink: string; qrText: string }>("/v1/business/invites", b),
      settings: (b: { sharesPrinterStatus?: boolean; autoRunningLow?: boolean }) => patch("/v1/business/settings", b),
    },
    catalogue: {
      categories: () => get<CategorySummary[]>("/v1/catalogue/categories"),
      products: (p: { category?: string; q?: string } = {}) => get<ProductCard[]>(`/v1/catalogue/products${qs(p)}`),
      product: (slug: string) => get<ProductDetail>(`/v1/catalogue/products/${slug}`),
      spareParts: (model?: string) => get<SparePart[]>(`/v1/catalogue/spare-parts${qs({ model })}`),
    },
    prices: { get: (productIds: string[]) => post<PriceResponse[]>("/v1/prices", { productIds }) },
    errors: { u2: (code: string) => get<ErrorCodeEntry>(`/v1/errors/u2/${encodeURIComponent(code)}`), sph: () => get<ErrorCodeEntry[]>("/v1/errors/sph") },
    uploads: { presign: (purpose: string, fileName: string, contentType: string) => post<{ key: string; url: string }>("/v1/uploads/presign", { purpose, fileName, contentType }) },
    quotes: {
      list: () => get<QuoteSummary[]>("/v1/quotes"),
      get: (id: string) => get<Record<string, unknown> & { pdfUrl: string | null }>(`/v1/quotes/${id}`),
      request: (b: { source: "catalogue" | "reorder" | "team_request" | "agent"; items: { productId: string; qty: number }[]; siteId?: string; voucherIds?: string[]; tradeInId?: string; useReferralCredit?: boolean; notes?: string; forBusinessId?: string }) => post<{ id: string; requestNo: string; route: "auto" | "review"; totalCents: number | null }>("/v1/quotes", b),
      getMyPrice: (productId: string, siteId?: string) => post<{ id: string; requestNo: string; route: "auto" | "review" }>("/v1/quotes/get-my-price", { productId, siteId }),
      accept: (id: string, b: { name: string; position: string; poNumber?: string; poFileKey?: string; poAmountCents?: number; acknowledgePoMismatch?: boolean; pay: "card" | "becs" | "xero_link" | "terms"; paymentMethodId?: string }) =>
        post<{ ok: boolean; orderId?: string; code?: string; message?: string; quoteTotalCents?: number; poAmountCents?: number }>(`/v1/quotes/${id}/accept`, b),
      decline: (id: string, reason: "price" | "timing" | "product" | "elsewhere" | "other", note?: string) => post(`/v1/quotes/${id}/decline`, { reason, note }),
      cancel: (id: string, reason: string) => post(`/v1/quotes/${id}/cancel`, { reason }),
      rerequest: (id: string) => post(`/v1/quotes/${id}/rerequest`),
    },
    orders: {
      list: () => get<{ id: string; status: string; requestNo: string; totalCents: number | null; carrier: string | null; trackingNo: string | null; trackingUrl: string | null; createdAt: string; paymentMethod?: string; xeroQuoteNumber?: string | null; xeroInvoiceNumber?: string | null; xeroOnlineInvoiceUrl?: string | null; paidAt?: string | null; dispatchedAt?: string | null }[]>("/v1/orders"),
      get: (id: string) => get<Record<string, unknown>>(`/v1/orders/${id}`),
    },
    rfqs: { create: (b: { category: string; description: string; fields?: Record<string, string>; fileKeys?: string[]; poWithoutQuote?: boolean; forBusinessId?: string }) => post("/v1/rfqs", b), list: () => get("/v1/rfqs") },
    trials: {
      list: () => get<{ id: string; kind: string; status: string; productId: string | null; unitSerial: string | null; startsOn: string | null; dueOn: string | null; createdAt: string; details: Record<string, string> }[]>("/v1/trials"),
      create: (b: { kind: "printer_request" | "trial" | "sample_print"; productId?: string; details?: Record<string, string>; mediaKeys?: string[]; agreementVersion?: string }) => post("/v1/trials", b),
    },
    tradeIns: { create: (b: Record<string, unknown>) => post("/v1/trade-ins", b) },
    payments: {
      setupIntent: (kind: "card" | "au_becs_debit") => post<{ setupIntentClientSecret: string; customerId: string; ephemeralKey: string }>("/v1/payments/setup-intent", { kind }),
      save: (stripePaymentMethodId: string) => post("/v1/payments/methods", { stripePaymentMethodId }),
      list: () => get<{ id: string; type: string; brand: string | null; last4: string | null; expMonth: number | null; expYear: number | null }[]>("/v1/payments/methods"),
      remove: (id: string) => del(`/v1/payments/methods/${id}`),
    },
    printers: {
      list: () => get<{ id: string; model: string; serial: string; site: string | null; line: string | null; warrantyEndsOn: string | null; consolePrinterId: string | null; mac: string | null; consoleStatus: string | null; firmwareUpdate: string | null; family: string | null; qrCode: string | null }[]>("/v1/printers"),
      get: (id: string) => get<Record<string, unknown>>(`/v1/printers/${id}`),
      qr: (code: string) => get<{ action: "sign_in" | "open" | "claim" | "not_yours"; equipmentId?: string; model?: string; serialHint?: string }>(`/v1/printers/qr/${code}`),
      /** What warranty this printer will get (v3 decision 50) — shown before the customer submits. */
      warrantyPreview: (b: { qrCode?: string; serial?: string; invoiceNo?: string; model?: string; productId?: string; installDate?: string }) =>
        post<{ kind: "standard" | "app_extension" | "expired" | "needs_review" | "not_yours"; label: string; needsTestPrint?: boolean; endDate?: string | null; model?: string | null }>("/v1/printers/warranty-preview", b),
      /** Serial number typed in + photo of the serial label are both required. Test print photo is required for the 12-month extension. */
      register: (b: { qrCode?: string; serial: string; invoiceNo?: string; model?: string; productId?: string; siteId?: string; lineId?: string; installDate: string; serialPhotoKey: string; testPrintPhotoKey?: string; photoKeys?: string[] }) =>
        post<{ equipmentId: string; registration: "approved" | "pending"; warranty: { kind: string; label: string }; warrantyNote: string }>("/v1/printers/register", b),
    },
    console: {
      list: () => get<{ printers: ConsolePrinter[]; gateways: GatewaySummary[]; canControl: boolean; canManage: boolean }>("/v1/console"),
      add: (b: { name: string; mac: string; connectionType?: "printer_wifi" | "site_wifi" | "ethernet"; ipAddress?: string; siteId?: string; lineId?: string; equipmentId?: string; wifiPassword?: string; model?: string; serial?: string }) => post<ConsolePrinter>("/v1/console/printers", b),
      update: (id: string, b: Record<string, unknown>) => patch(`/v1/console/printers/${id}`, b),
      remove: (id: string) => del(`/v1/console/printers/${id}`),
      connectInfo: (id: string) => get<{ id: string; mac: string; connectionType: string; ssid: string | null; ipAddress: string | null; webConsoleUrl: string | null; wifiPassword: string | null }>(`/v1/console/printers/${id}/connect`),
      authorize: (id: string, command: "start" | "stop" | "set_ip") => post<{ allowed: boolean; reason?: string }>(`/v1/console/printers/${id}/authorize`, { command }),
      snapshots: (items: { printerId?: string; mac?: string; snapshot: PrinterSnapshot }[]) => post<{ updated: string[] }>("/v1/console/snapshots", { items }),
      commands: (items: { printerId: string; command: string; messageNo?: number; network?: string; device: "phone" | "tablet" | "desktop"; result: "ok" | "error" | "blocked"; detail?: string; at: string }[]) => post("/v1/console/commands", { items }),
      history: (id: string, days = 7) => get<{ status: unknown[]; commands: unknown[] }>(`/v1/console/printers/${id}/history?days=${days}`),
    },
    gateways: {
      create: (b: { name: string; siteId?: string; pcName?: string; os?: string; appVersion?: string; settings?: Record<string, unknown> }) => post<{ id: string; token: string }>("/v1/gateways", b),
      update: (id: string, b: Record<string, unknown>) => patch(`/v1/gateways/${id}`, b),
      remove: (id: string) => del(`/v1/gateways/${id}`),
    },
    software: {
      nexlink: (d: { platform: string; sdkInt?: number; abis?: string[] }) => post<{ decision: NexLinkDecision; url?: string; packageName?: string; installSteps?: string[]; locked?: string }>("/v1/software/nexlink", d),
      xonnectCheck: (b: { specs: PcSpecs; printers: number; edition: XonnectEdition; years?: number; checkedBy: "desktop_auto" | "questionnaire"; siteId?: string; pcAddress?: string; email?: boolean }) => post<{ check: XonnectCheck; url?: string; manualUrl?: string; sizeMb?: number; port?: number; locked?: string; offer?: string }>("/v1/software/xonnect/check", b),
      netCommander: (platform: string) => post<{ ok: boolean; url?: string; message?: string }>("/v1/software/net-commander", { platform }),
      firmware: () => get<{ family: string; label: string; guide: string; locked: boolean; caution: string }[]>("/v1/software/firmware"),
      firmwareLink: (family: string) => post<{ url: string }>(`/v1/software/firmware/${family}/link`),
    },
    downloads: {
      list: (p: { q?: string; section?: string; product?: string } = {}) => get<DownloadItem[]>(`/v1/downloads${qs(p)}`),
      link: (id: string) => post<{ url: string; fileName: string; resumable: boolean }>(`/v1/downloads/${id}/link`),
      share: (targetType: "product" | "document" | "video", targetId: string) => post<{ url: string }>("/v1/share", { targetType, targetId }),
    },
    watch: () => get<{ youtube: { id: string; title: string; videos: { id: string; title: string; thumb: string }[] }[]; branded: { id: string; title: string; url: string; poster: string | null }[] }>("/v1/watch"),
    gallery: () => get<{ id: string; url: string | null; caption: string | null; industry: string | null }[]>("/v1/gallery"),
    videos: { submit: (b: { storageKey: string; equipmentId?: string; product?: string; lineSpeed?: string; permissionLevel: string; consentPeopleShown: true }) => post("/v1/videos", b) },
    rewards: {
      get: () => get<RewardsSummary & { pendingVideoRewards: { videoId: string; title: string; options: { type: string; label: string }[] }[] }>("/v1/rewards"),
      chooseVideoReward: (videoId: string, type: "video_ink" | "video_cartridge" | "video_printer") => post(`/v1/rewards/video/${videoId}/choose`, { type }),
    },
    team: {
      groups: () => get<{ id: string; name: string; isAllTeam: boolean }[]>("/v1/team/groups"),
      requests: () => get<TeamRequestSummary[]>("/v1/team/requests"),
      request: (id: string) => get<Record<string, unknown>>(`/v1/team/requests/${id}`),
      create: (b: { type: TeamRequestSummary["type"]; title: string; groupId?: string; equipmentId?: string; consolePrinterId?: string; productId?: string; qty?: number; urgency?: string; description?: string; mediaKeys?: string[] }) => post("/v1/team/requests", b),
      decide: (id: string, b: { action: "order" | "quote" | "support" | "decline"; items?: { productId: string; qty: number }[]; note?: string }) => post(`/v1/team/requests/${id}/decide`, b),
    },
    chat: {
      thread: (type: string, id: string) => get<{ threadId: string; messages: { id: string; author: string; mine: boolean; body: string | null; attachments: string[]; at: string }[] }>(`/v1/chat/${type}/${id}`),
      send: (type: string, id: string, b: { body?: string; attachmentKeys?: string[] }) => post(`/v1/chat/${type}/${id}`, b),
    },
    support: {
      create: (b: { problemType: string; urgency: string; description: string; equipmentId?: string; consolePrinterId?: string; errorCode?: string; cartridgeSerialPhotoKey?: string; testPrintPhotoKey?: string; mediaKeys?: string[] }) => post<{ id: string; ticketNo: string; careGuideReminder?: boolean }>("/v1/support/tickets", b),
      list: () => get<Record<string, unknown>[]>("/v1/support/tickets"),
      get: (id: string) => get<Record<string, unknown>>(`/v1/support/tickets/${id}`),
    },
    agents: {
      agreement: () => get<{ version: string; text: string; publishedAt: string }>("/v1/agents/agreement"),
      status: () =>
        get<{
          businessType: string | null;
          businessApproved: boolean;
          needsApplication: boolean;
          profile: { status: string; tier: string; agreementVersion: string | null; approvedAt: string | null } | null;
          agreementVersion: string;
          link: { code: string; url: string } | null;
        }>("/v1/agents/status"),
      apply: (b: {
        answers: {
          businessType: string;
          industries: string[];
          regions: string[];
          sells: string;
          codingBrands?: string;
          expectedPrinterSales?: string;
          workMode: "refer_only" | "buy_and_resell";
          website?: string;
          referees?: string;
          gstRegistered: boolean;
          declarations: string[];
        };
        agreement: { version: string; name: string; position: string };
      }) => post<{ status: string }>("/v1/agents/apply", b),
      dashboard: () =>
        get<{
          profile: { status: string; tier: string; agreementVersion: string | null } | null;
          needsApplication: boolean;
          summary: { leadTotal: number; openQuotes: number; activeTrials: number };
          leads: { status: string; n: number }[];
          quotes: { status: string; n: number; total: number }[];
          commission: { status: string; total: number }[];
          activeTrials: number;
          news: { id: string; title: string; body: string; link: string | null }[];
          link: { code: string; url: string; clicks: number; signups: number } | null;
        }>("/v1/agents/dashboard"),
      leads: () =>
        get<
          {
            id: string;
            businessName: string;
            abn: string | null;
            contactName: string | null;
            email: string | null;
            phone: string | null;
            industry: string | null;
            need: string | null;
            source: string;
            status: string;
            protectedUntil: string | null;
            acceptedAt: string | null;
            createdAt: string;
          }[]
        >("/v1/agents/leads"),
      addLead: (b: {
        businessName: string;
        abn?: string;
        contactName?: string;
        email?: string;
        phone?: string;
        industry?: string;
        need?: string;
        photoKeys?: string[];
        source?: "agent" | "store_walk" | "event" | "agent_site";
      }) => post<{ id: string; status: string; message: string }>("/v1/agents/leads", b),
      commissions: () =>
        get<
          {
            id: string;
            amountCents: number;
            rate: string;
            status: string;
            payableFrom: string | null;
            statementMonth: string | null;
            createdAt: string;
            quoteId: string | null;
            orderId: string | null;
          }[]
        >("/v1/agents/commissions"),
      news: () => get<{ id: string; title: string; body: string; link: string | null; publishedAt: string | null }[]>("/v1/agents/news"),
      // ---- Agent v3.1 (apps/api/src/routes/agent-v31.ts). All need an approved agent (agent_leads). ----
      /** Customers this agent has nominated for consumables allocation (nominated | approved | rejected | ended). */
      allocations: () => get<AgentAllocation[]>("/v1/agents/allocations"),
      nominateAllocation: (b: { businessName: string; abn?: string; customerBusinessId?: string }) => post<AgentAllocation>("/v1/agents/allocations", b),
      /** requestedBps is basis points, integer 1..5000 (1000 = 10%). Allocation must be approved. */
      requestDiscount: (b: { allocationId: string; requestedBps: number; reason: string }) => post<{ id: string; status: string; requestedBps: number }>("/v1/agents/discount-requests", b),
      /** Postcode-only enquiry pins (own pins only). Never stores street, name, phone or email. */
      pins: () => get<AgentPin[]>("/v1/agents/pins"),
      addPin: (postcode: string) => post<{ id: string; postcode: string; expiresAt: string }>("/v1/agents/pins", { postcode }),
      earnings: () => get<AgentEarnings>("/v1/agents/earnings"),
      /** Minimum $100 (10,000 cents). Requests only — no money moves automatically. */
      requestPayout: (amountCents: number) => post<AgentPayout>("/v1/agents/payouts", { amountCents }),
      /** The agent's own ad campaigns, newest first. */
      campaigns: () => get<AgentCampaign[]>("/v1/agents/campaigns"),
      /** Submit a postcode ad campaign for review. */
      createAdCampaign: (b: { title: string; postcodes: string[]; templateCode?: string; proofKeys?: string[] }) =>
        post<{ id: string; title: string; status: string; postcodes: string[]; quarter: string }>("/v1/agents/ad-campaigns", b),
    },
    mailingList: {
      get: () => get<{ subscribed: boolean; pending: boolean; consentText: string; interests: string[] }>("/v1/me/mailing-list"),
      set: (subscribed: boolean, source: "app" | "desktop" | "website" = "app", interests: string[] = []) => req<{ subscribed: boolean; pending?: boolean }>("PUT", "/v1/me/mailing-list", { subscribed, source, interests }),
      subscribe: (b: { email: string; name?: string; businessName?: string; source?: "website" | "agent_site" | "event"; agentCode?: string; interests?: string[]; consent: true }) => post<{ ok: boolean; status: "check_email" | "already_subscribed" }>("/v1/mailing-list/subscribe", b),
      confirm: (token: string) => post<{ ok: boolean; email: string }>(`/v1/mailing-list/confirm/${token}`),
      unsubscribe: (token: string) => post<{ ok: boolean; email: string }>(`/v1/mailing-list/unsubscribe/${token}`),
    },
    websiteKit: {
      get: () => get<{ code: string; previewUrl: string; iframe: string; link: string; rules: string[] }>("/v1/agents/website-kit"),
      showcase: (code: string) => get<{ agent: string; products: { slug: string; name: string; category: string; shortDescription: string; imageUrl: string | null; warrantyText: string | null }[] }>(`/v1/embed/${code}`),
      enquire: (code: string, b: { name: string; businessName: string; email: string; phone?: string; product?: string; message?: string; privacyConsent: true; marketing?: boolean; website?: string }) => post<{ ok: boolean; ref: string }>(`/v1/embed/${code}/enquiry`, b),
    },
    inbox: { list: () => get<{ id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string }[]>("/v1/inbox"), read: (id: string) => post(`/v1/inbox/${id}/read`) },
    /** App Plan v3.3 Stage 1B: rewards wallet, referrals, terms, uploads, My line, search logging. */
    v33: {
      rewards: () => get<V33Rewards>("/v1/v33/rewards"),
      chooseReward: (claimId: string, index: number) => post<{ ok: true }>(`/v1/v33/rewards/claims/${claimId}/choose`, { index }),
      redemption: (quoteId: string) => get<V33RedemptionPlan>(`/v1/v33/quotes/${quoteId}/redemption`),
      referrals: () => get<{ types: Record<"A" | "B" | "C", string>; referrals: V33Referral[] }>("/v1/v33/referrals"),
      refer: (b: V33ReferralInput) => post<{ id: string; code: string; stage: string; message: string; shareLink: string | null }>("/v1/v33/referrals", b),
      terms: () => get<{ terms: V33Terms[] }>("/v1/v33/terms"),
      termsOutstanding: (moment?: string) => get<{ outstanding: { set: string; version: string; reaccept: boolean; label: string }[] }>(`/v1/v33/terms/outstanding${qs({ moment })}`),
      acceptTerms: (b: { set: string; version: string; name: string; position?: string; device?: string }) => post<{ ok: true }>("/v1/v33/terms/accept", b),
      uploads: () => get<{ uploads: { id: string; type: string; purpose: string; link: string | null; decision: string; reason: string | null; createdAt: string }[] }>("/v1/v33/uploads"),
      upload: (b: { type: "video" | "photo" | "post_link"; purpose: string; fileKey?: string; link?: string; mime?: string; sizeBytes?: number; sha256?: string; printerId?: string; milestoneStep?: number }) => post<{ id: string; decision: string; problems: string[]; help: string }>("/v1/v33/uploads", b),
      lineMachine: (printerId: string) => get<{ machineTypes: string[]; machines: V33LineMachine[] }>(`/v1/v33/printers/${printerId}/line-machine`),
      addLineMachine: (printerId: string, b: Omit<V33LineMachine, "id" | "approved" | "createdAt">) => post<V33LineMachine>(`/v1/v33/printers/${printerId}/line-machine`, b),
      logSearch: (b: { q: string; place?: string; kind?: "search" | "question"; resultCount?: number }) => post<{ ok: true; logged: boolean }>("/v1/v33/search-log", b),
    },
    admin: {
      dashboard: () => get<Record<string, number>>("/v1/admin/dashboard"),
      get: <T = unknown>(path: string) => get<T>(`/v1/admin${path}`),
      post: <T = unknown>(path: string, b?: unknown) => post<T>(`/v1/admin${path}`, b),
      patch: <T = unknown>(path: string, b: unknown) => patch<T>(`/v1/admin${path}`, b),
      put: <T = unknown>(path: string, b: unknown) => req<T>("PUT", `/v1/admin${path}`, b),
    },
  };
}

export type Api = ReturnType<typeof createClient>;

/** Site Gateway client (desktop app) — authenticates with the gateway token, not a user session. */
export function createGatewayClient(baseUrl: string, token: string, fetchImpl: typeof fetch = fetch) {
  const h = { authorization: `Gateway ${token}`, "content-type": "application/json", accept: "application/json" };
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetchImpl(`${baseUrl}/v1/gateway${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, json?.message ?? `Gateway request failed (${res.status})`);
    return json as T;
  }
  return {
    config: () => call<{ gatewayId: string; name: string; settings: { intervalSeconds: number; cycleSoftAp: boolean; shiftHoursOnly: boolean; shiftStart?: string; shiftEnd?: string }; printers: { id: string; name: string; mac: string; connectionType: "printer_wifi" | "site_wifi" | "ethernet"; ipAddress: string | null; ssid: string | null; wifiPassword: string | null }[] }>("GET", "/config"),
    report: (snapshots: { printerId: string; snapshot: PrinterSnapshot }[], heartbeat: { pcName?: string; os?: string; appVersion?: string }) => call<{ updated: string[]; nextReportSeconds: number }>("POST", "/report", { snapshots, heartbeat }),
  };
}
