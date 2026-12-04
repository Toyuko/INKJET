/**
 * Xero Accounting API (OAuth 2.0, one organisation: INKJETPRINT). Plan 05.6.
 * Test against the Xero DEMO COMPANY only. Xero has no "email a quote" call, so the app fetches
 * the quote PDF and emails it itself.
 */
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import type { QuoteLine } from "@ijp/shared";
import { db, t } from "../db";
import { env } from "../env";
import { getSetting, safeEqual } from "../lib/util";

const API = "https://api.xero.com/api.xro/2.0";
const TOKEN_URL = "https://identity.xero.com/connect/token";
export const XERO_SCOPES = "offline_access accounting.transactions accounting.contacts accounting.settings.read accounting.attachments";

interface Tokens { access_token: string; refresh_token: string; expires_at: number }

export function xeroConnectUrl(state: string): string {
  const p = new URLSearchParams({ response_type: "code", client_id: env.XERO_CLIENT_ID, redirect_uri: env.XERO_REDIRECT_URI, scope: XERO_SCOPES, state });
  return `https://login.xero.com/identity/connect/authorize?${p}`;
}

async function saveTokens(json: { access_token: string; refresh_token: string; expires_in: number }) {
  const value: Tokens = { access_token: json.access_token, refresh_token: json.refresh_token, expires_at: Date.now() + (json.expires_in - 60) * 1000 };
  await db.insert(t.settings).values({ key: "xero_tokens", value }).onConflictDoUpdate({ target: t.settings.key, set: { value, updatedAt: new Date() } });
  return value;
}

async function tokenRequest(body: URLSearchParams) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${env.XERO_CLIENT_ID}:${env.XERO_CLIENT_SECRET}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Xero token error ${res.status}: ${await res.text()}`);
  return saveTokens((await res.json()) as { access_token: string; refresh_token: string; expires_in: number });
}

export async function xeroExchangeCode(code: string) {
  return tokenRequest(new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: env.XERO_REDIRECT_URI }));
}

async function accessToken(): Promise<string> {
  const tk = await getSetting<Tokens | null>("xero_tokens", null);
  if (!tk) throw new Error("Xero is not connected. An admin must connect Xero in Admin › Settings › Integrations.");
  if (tk.expires_at > Date.now()) return tk.access_token;
  return (await tokenRequest(new URLSearchParams({ grant_type: "refresh_token", refresh_token: tk.refresh_token }))).access_token;
}

async function xero<T>(method: string, path: string, body?: unknown, accept = "application/json"): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, "xero-tenant-id": env.XERO_TENANT_ID, accept, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 429) throw new Error(`Xero rate limit — retry after ${res.headers.get("retry-after")}s`);
  if (!res.ok) throw new Error(`Xero ${method} ${path} → ${res.status}: ${await res.text()}`);
  return (accept === "application/pdf" ? Buffer.from(await res.arrayBuffer()) : await res.json()) as T;
}

/** Xero account codes per line type (set by Robin and the bookkeeper in admin). */
interface Accounts { sales: string; voucher_video: string; voucher_loyalty: string; voucher_deal: string; trade_in: string; referral_credit: string; freight: string; card_clearing: string }
const DEFAULT_ACCOUNTS: Accounts = { sales: "200", voucher_video: "200", voucher_loyalty: "200", voucher_deal: "200", trade_in: "200", referral_credit: "200", freight: "200", card_clearing: "090" };

function lineItems(lines: QuoteLine[], acc: Accounts, itemCodes: Record<string, string | null>) {
  return lines.map((l) => ({
    Description: l.description,
    Quantity: l.qty,
    UnitAmount: l.unitCents / 100,
    ItemCode: l.productId ? itemCodes[l.productId] ?? undefined : undefined,
    AccountCode: acc[l.xeroAccount ?? "sales"],
    TaxType: "OUTPUT",
    Tracking: [{ Name: env.XERO_TRACKING_CATEGORY, Option: env.XERO_TRACKING_OPTION }],
  }));
}

/** Link a business to one Xero contact: match by ABN, then name, else create. */
export async function ensureContact(businessId: string): Promise<string> {
  const [b] = await db.select().from(t.businesses).where(eq(t.businesses.id, businessId));
  if (!b) throw new Error("Business not found");
  if (b.xeroContactId) return b.xeroContactId;
  const owner = await db.select({ email: t.user.email }).from(t.members).innerJoin(t.user, eq(t.user.id, t.members.userId)).where(eq(t.members.businessId, businessId)).limit(1);
  const abn = b.abn?.replace(/\s/g, "");
  let id: string | undefined;
  if (abn) {
    const r = await xero<{ Contacts: { ContactID: string }[] }>("GET", `Contacts?where=${encodeURIComponent(`TaxNumber=="${abn}"`)}`);
    id = r.Contacts[0]?.ContactID;
  }
  if (!id) {
    const r = await xero<{ Contacts: { ContactID: string }[] }>("GET", `Contacts?where=${encodeURIComponent(`Name=="${b.name.replace(/"/g, "")}"`)}`);
    id = r.Contacts[0]?.ContactID;
  }
  if (!id) {
    const r = await xero<{ Contacts: { ContactID: string }[] }>("POST", "Contacts", { Contacts: [{ Name: b.name, TaxNumber: abn, EmailAddress: owner[0]?.email }] });
    id = r.Contacts[0]!.ContactID;
  }
  await db.update(t.businesses).set({ xeroContactId: id }).where(eq(t.businesses.id, businessId));
  return id;
}

export async function createXeroQuote(quoteId: string, asDraft: boolean) {
  const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, quoteId));
  if (!q || !q.lines) throw new Error("Quote has no priced lines");
  const contactId = await ensureContact(q.businessId);
  const acc = await getSetting<Accounts>("xero_accounts", DEFAULT_ACCOUNTS);
  const prods = await db.select({ id: t.products.id, code: t.products.xeroItemCode }).from(t.products);
  const codes = Object.fromEntries(prods.map((p) => [p.id, p.code]));
  const terms = await getSetting<string>("quote_terms", "Prices ex GST. Quote valid 30 days. INKJETPRINT terms of trade apply.");
  const disclosure = q.agentBusinessId ? "\nThis quote was referred by an INKJETPRINT agent, who may receive a commission from INKJETPRINT." : "";
  const today = new Date();
  const expiry = new Date(today.getTime() + 30 * 864e5);
  const r = await xero<{ Quotes: { QuoteID: string; QuoteNumber: string }[] }>("POST", "Quotes", {
    Quotes: [{
      Contact: { ContactID: contactId },
      Date: today.toISOString().slice(0, 10),
      ExpiryDate: expiry.toISOString().slice(0, 10),
      LineAmountTypes: "Exclusive",
      LineItems: lineItems(q.lines, acc, codes),
      Reference: q.poNumber ?? q.requestNo,
      Terms: terms + disclosure,
      Status: asDraft ? "DRAFT" : "SENT",
    }],
  });
  const created = r.Quotes[0]!;
  await db.update(t.quotes).set({ xeroQuoteId: created.QuoteID, xeroQuoteNumber: created.QuoteNumber, status: asDraft ? "draft" : "sent", expiresAt: expiry, updatedAt: new Date() }).where(eq(t.quotes.id, quoteId));
  return created;
}

export async function quotePdf(xeroQuoteId: string): Promise<Buffer> {
  return xero<Buffer>("GET", `Quotes/${xeroQuoteId}`, undefined, "application/pdf");
}

export async function setQuoteStatus(xeroQuoteId: string, status: "SENT" | "ACCEPTED" | "DECLINED" | "INVOICED") {
  const cur = await xero<{ Quotes: { Contact: { ContactID: string }; DateString?: string; Date?: string }[] }>("GET", `Quotes/${xeroQuoteId}`);
  const q = cur.Quotes[0]!;
  await xero("POST", `Quotes/${xeroQuoteId}`, { Quotes: [{ QuoteID: xeroQuoteId, Status: status, Contact: { ContactID: q.Contact.ContactID }, Date: (q.DateString ?? new Date().toISOString()).slice(0, 10) }] });
}

export async function attachToXero(kind: "Quotes" | "Invoices", id: string, fileName: string, content: Buffer, contentType: string) {
  const res = await fetch(`${API}/${kind}/${id}/Attachments/${encodeURIComponent(fileName)}`, {
    method: "PUT",
    headers: { authorization: `Bearer ${await accessToken()}`, "xero-tenant-id": env.XERO_TENANT_ID, "content-type": contentType, accept: "application/json" },
    body: new Uint8Array(content),
  });
  if (!res.ok) throw new Error(`Xero attachment failed ${res.status}`);
}

export async function invoiceFromQuote(quoteId: string, dueDays = 0): Promise<{ invoiceId: string; number: string; onlineUrl: string | null }> {
  const [q] = await db.select().from(t.quotes).where(eq(t.quotes.id, quoteId));
  if (!q?.lines) throw new Error("Quote not priced");
  const contactId = await ensureContact(q.businessId);
  const acc = await getSetting<Accounts>("xero_accounts", DEFAULT_ACCOUNTS);
  const prods = await db.select({ id: t.products.id, code: t.products.xeroItemCode }).from(t.products);
  const codes = Object.fromEntries(prods.map((p) => [p.id, p.code]));
  const due = new Date(Date.now() + dueDays * 864e5).toISOString().slice(0, 10);
  const r = await xero<{ Invoices: { InvoiceID: string; InvoiceNumber: string }[] }>("POST", "Invoices", {
    Invoices: [{ Type: "ACCREC", Contact: { ContactID: contactId }, LineAmountTypes: "Exclusive", LineItems: lineItems(q.lines, acc, codes), Reference: q.poNumber ?? q.xeroQuoteNumber ?? q.requestNo, Status: "AUTHORISED", DueDate: due }],
  });
  const inv = r.Invoices[0]!;
  let onlineUrl: string | null = null;
  try {
    const o = await xero<{ OnlineInvoices: { OnlineInvoiceUrl: string }[] }>("GET", `Invoices/${inv.InvoiceID}/OnlineInvoice`);
    onlineUrl = o.OnlineInvoices[0]?.OnlineInvoiceUrl ?? null;
  } catch {
    /* online invoice link is optional */
  }
  if (q.xeroQuoteId) await setQuoteStatus(q.xeroQuoteId, "INVOICED").catch(() => undefined);
  return { invoiceId: inv.InvoiceID, number: inv.InvoiceNumber, onlineUrl };
}

export async function recordPayment(invoiceId: string, amountCents: number, reference: string) {
  const acc = await getSetting<Accounts>("xero_accounts", DEFAULT_ACCOUNTS);
  await xero("PUT", "Payments", { Payments: [{ Invoice: { InvoiceID: invoiceId }, Account: { Code: acc.card_clearing }, Date: new Date().toISOString().slice(0, 10), Amount: amountCents / 100, Reference: reference }] });
}

export async function getInvoice(invoiceId: string) {
  const r = await xero<{ Invoices: { InvoiceID: string; Status: string; Contact: { ContactID: string }; LineItems: { ItemCode?: string; Quantity: number }[]; AmountDue: number; Type: string }[] }>("GET", `Invoices/${invoiceId}`);
  return r.Invoices[0]!;
}

/** RRP sync: Xero item sale price → price_list.rrp_cents (matched by Xero item code). */
export async function syncItems() {
  const r = await xero<{ Items: { Code: string; SalesDetails?: { UnitPrice?: number } }[] }>("GET", "Items");
  let updated = 0;
  for (const it of r.Items) {
    const price = it.SalesDetails?.UnitPrice;
    if (price == null) continue;
    const [p] = await db.select({ id: t.products.id }).from(t.products).where(eq(t.products.xeroItemCode, it.Code));
    if (!p) continue;
    const rrpCents = Math.round(price * 100);
    await db.insert(t.priceList).values({ productId: p.id, rrpCents, syncedFromXeroAt: new Date() }).onConflictDoUpdate({ target: t.priceList.productId, set: { rrpCents, syncedFromXeroAt: new Date() } });
    updated++;
  }
  return updated;
}

/** Xero webhook signature: base64 HMAC-SHA256 of the raw body with the webhook key. */
export function verifyXeroWebhook(rawBody: string, signature: string | undefined): boolean {
  if (!signature || !env.XERO_WEBHOOK_KEY) return false;
  const expected = createHmac("sha256", env.XERO_WEBHOOK_KEY).update(rawBody).digest("base64");
  return safeEqual(expected, signature);
}
