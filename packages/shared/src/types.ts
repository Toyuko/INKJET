/** API data shapes shared by the mobile app, desktop app, website/admin and API. */
import type { PriceDisplayMode, PriceView, ProductKind } from "./pricing";
import type { Role, MemberSettings } from "./roles";
import type { ConnectionType } from "./mac";
import type { ConsoleStatus, PrinterSnapshot } from "./printerStatus";

export interface Me {
  user: { id: string; name: string; email: string; emailVerified: boolean; mobile?: string | null };
  member: { id: string; role: Role; settings: MemberSettings; careGuideAckAt: string | null } | null;
  business: { id: string; name: string; abn: string | null; type: "customer" | "agent" | "distributor" | "partner"; approved: boolean; sharesPrinterStatus: boolean } | null;
  staff: { isStaff: boolean; isAdmin: boolean; twoFactorEnabled: boolean };
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  bannerUrl: string | null;
  productCount: number;
}

/** Catalogue card — NEVER contains a price. Prices come only from /prices. */
export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  category: string;
  kind: ProductKind;
  shortDescription: string;
  imageUrl: string | null;
  priceDisplayMode: PriceDisplayMode;
  registerable: boolean;
  trialEligible: boolean;
}

export interface ProductDetail extends ProductCard {
  keySpecs: string[];
  compatibleWith: string[];
  warrantyText: string | null;
  dangerousGoods: boolean;
  brochure: { id: string; title: string } | null;
  videos: { id: string; title: string; youtubeId?: string | null; url?: string | null }[];
  gallery: string[];
  stockStatus: string | null;
  leadTime: string | null;
  shareUrl: string;
}

export interface PriceResponse {
  productId: string;
  view: PriceView;
}

export interface SparePart {
  partNumber: string;
  name: string;
  section: string;
  description: string;
  fits: string[];
  imageUrl: string | null;
  thumbUrl: string | null;
}

export interface ConsolePrinter {
  id: string;
  equipmentId: string | null;
  name: string;
  model: string | null;
  serial: string | null;
  mac: string;
  connectionType: ConnectionType;
  ipAddress: string | null;
  siteId: string | null;
  siteName: string | null;
  line: string | null;
  firmware: string | null;
  status: ConsoleStatus;
  alarmText: string | null;
  inkPercent: (number | null)[];
  lastSnapshot: PrinterSnapshot | null;
  lastCheckedAt: string | null;
  checkedBy: "phone" | "tablet" | "desktop" | "gateway" | null;
  gatewayId: string | null;
  firmwareUpdateAvailable: string | null;
  /** True when a Soft AP password was stored for this printer (decision 47). Never includes the secret. */
  hasWifiPassword?: boolean;
}

export interface GatewaySummary {
  id: string;
  name: string;
  siteName: string | null;
  online: boolean;
  lastSeenAt: string | null;
  printersWatched: number;
  appVersion: string | null;
  pcName: string | null;
}

export interface QuoteSummary {
  id: string;
  requestNo: string;
  xeroNumber: string | null;
  status: "requested" | "draft" | "sent" | "viewed" | "accepted" | "invoiced" | "paid" | "declined" | "expired";
  route: "auto" | "review";
  source: string;
  totalCents: number | null;
  createdAt: string;
  expiresAt: string | null;
  itemsLabel: string;
}

export interface TeamRequestSummary {
  id: string;
  type: "ink" | "printer_problem" | "printer" | "machinery" | "spare_parts" | "training_service" | "other";
  title: string;
  status: "open" | "approved" | "sent" | "quoted" | "ordered" | "dispatched" | "delivered" | "done" | "declined";
  requestedBy: string;
  printerName: string | null;
  createdAt: string;
  messageCount: number;
}

export interface DownloadItem {
  id: string;
  title: string;
  section: string;
  product: string | null;
  sizeMb: number | null;
  locked: boolean;
  lockReason?: string;
  updatedLabel?: string | null;
  fileType: string;
}

export interface RewardsSummary {
  loyalty: { into: number; threshold: number; remaining: number; label: string };
  vouchers: { id: string; type: string; label: string; expiresAt: string }[];
  creditCents: number;
  referral: { code: string; url: string; signups: number };
}
