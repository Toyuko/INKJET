/**
 * Request context: who is calling. Every route reads `c.get("actor")` and every permission
 * check happens here on the server — never trust the app to hide something.
 */
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { and, eq } from "drizzle-orm";
import { can, DEFAULT_SETTINGS, type Actor, type Capability, type Role } from "@ijp/shared";
import { auth } from "../auth";
import { db, t } from "../db";
import { env } from "../env";

export interface Caller extends Actor {
  userId: string | null;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  memberId: string | null;
  businessName: string | null;
  businessType: "customer" | "agent" | "distributor" | "partner" | null;
  isStaff: boolean;
  isAdmin: boolean;
  staffAreas: string[];
}

export type AppEnv = { Variables: { actor: Caller; gateway?: typeof t.gateways.$inferSelect } };

const PUBLIC: Caller = {
  role: "public", approved: false, businessId: null, settings: DEFAULT_SETTINGS.public,
  userId: null, email: null, name: null, emailVerified: false, twoFactorEnabled: false, memberId: null, businessName: null, businessType: null, isStaff: false, isAdmin: false, staffAreas: [],
};

/** Loads the caller. A user can belong to several businesses; the app sends X-Business-Id to choose. */
export const loadActor = createMiddleware<AppEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    c.set("actor", PUBLIC);
    return next();
  }
  const u = session.user;
  const emailVerified = Boolean(u.emailVerified);
  const twoFactorEnabled = Boolean((u as { twoFactorEnabled?: boolean }).twoFactorEnabled);
  const [staffRow] = await db.select().from(t.staff).where(eq(t.staff.userId, u.id)).limit(1);
  if (staffRow) {
    const role: Role = staffRow.role === "admin" ? "admin" : "staff";
    c.set("actor", {
      ...PUBLIC, role, approved: true, settings: DEFAULT_SETTINGS[role], userId: u.id, email: u.email, name: u.name, emailVerified, twoFactorEnabled,
      isStaff: true, isAdmin: staffRow.role === "admin", staffAreas: staffRow.areas ?? [],
    });
    return next();
  }
  const wanted = c.req.header("x-business-id");
  const rows = await db
    .select({ m: t.members, b: t.businesses })
    .from(t.members)
    .innerJoin(t.businesses, eq(t.members.businessId, t.businesses.id))
    .where(and(eq(t.members.userId, u.id), eq(t.members.status, "active")));
  const pick = rows.find((r) => r.b.id === wanted) ?? rows[0];
  if (!pick) {
    c.set("actor", { ...PUBLIC, role: "awaiting_approval", userId: u.id, email: u.email, name: u.name, emailVerified, twoFactorEnabled });
    return next();
  }
  const approved = pick.b.accessLevel === "approved";
  const role: Role = approved ? (pick.m.role as Role) : "awaiting_approval";
  c.set("actor", {
    role,
    approved,
    businessId: pick.b.id,
    businessName: pick.b.name,
    businessType: pick.b.type,
    businessSharesPrinterStatus: pick.b.sharesPrinterStatus,
    settings: {
      pricePermission: pick.m.pricePermission,
      canPay: pick.m.canPay,
      payLimitCents: pick.m.payLimitCents,
      canApproveRequests: pick.m.canApproveRequests,
      canControlPrinters: pick.m.canControlPrinters,
    },
    userId: u.id,
    email: u.email,
    name: u.name,
    emailVerified,
    twoFactorEnabled,
    memberId: pick.m.id,
    isStaff: false,
    isAdmin: false,
    staffAreas: [],
  });
  return next();
});

export function requireUser(a: Caller): asserts a is Caller & { userId: string } {
  if (!a.userId) throw new HTTPException(401, { message: "Please sign in." });
}

/** Email verification is separate from business approval. */
export function requireVerifiedEmail(a: Caller): asserts a is Caller & { userId: string; email: string } {
  requireUser(a);
  if (!a.emailVerified) throw new HTTPException(403, { message: "Please verify your email first." });
}

export function requireBusiness(a: Caller): asserts a is Caller & { userId: string; businessId: string } {
  requireUser(a);
  if (!a.businessId) throw new HTTPException(403, { message: "Join or register a business first." });
}

export function requireApproved(a: Caller): asserts a is Caller & { userId: string; businessId: string } {
  requireBusiness(a);
  if (!a.approved) throw new HTTPException(403, { message: "Your account is waiting for approval." });
}

export function requireCan(a: Caller, cap: Capability) {
  if (!can(a, cap)) throw new HTTPException(403, { message: "You don't have permission to do that." });
}

/**
 * Staff gate. Optional `area` is enforced when the staff row has a non-empty areas list
 * (empty areas = unscoped access for that staff member). Admins always pass area checks.
 */
export function requireStaff(a: Caller, area?: string): asserts a is Caller & { userId: string } {
  if (!a.isStaff) throw new HTTPException(403, { message: "INKJETPRINT staff only." });
  if (env.REQUIRE_STAFF_2FA && !a.twoFactorEnabled) {
    throw new HTTPException(403, { message: "Turn on two-factor authentication before using the admin portal." });
  }
  if (area && !a.isAdmin && a.staffAreas.length > 0 && !a.staffAreas.includes(area)) {
    throw new HTTPException(403, { message: "Not assigned to you." });
  }
}

export function requireAdmin(a: Caller): asserts a is Caller & { userId: string } {
  if (!a.isAdmin) throw new HTTPException(403, { message: "INKJETPRINT admin only." });
  if (env.REQUIRE_STAFF_2FA && !a.twoFactorEnabled) {
    throw new HTTPException(403, { message: "Turn on two-factor authentication before using the admin portal." });
  }
}
