/**
 * One call for every notification: in-app inbox (always), push and email per the template's channels.
 * Templates are the "Notifications" tab (N001…). Service messages are always on; marketing only to opted-in users.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, t } from "../db";
import { enqueue } from "./queue";

export function fill(text: string, vars: Record<string, string | number | null | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] == null ? "" : String(vars[k])));
}

export async function notify(
  userIds: string[],
  templateCode: string,
  vars: Record<string, string | number | null | undefined> = {},
  opts: { link?: string; marketing?: boolean; fallback?: { title: string; text: string; channels?: string } } = {},
) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return;
  const tpl = await db.query.notificationTemplates.findFirst({ where: (n, { eq }) => eq(n.code, templateCode) });
  const title = fill(tpl?.title ?? opts.fallback?.title ?? "INKJETPRINT", vars);
  const body = fill(tpl?.text ?? opts.fallback?.text ?? "", vars);
  const channels = (tpl?.channels ?? opts.fallback?.channels ?? "Push").toLowerCase();

  let recipients = ids;
  if (opts.marketing) {
    const ok = await db.select({ userId: t.members.userId }).from(t.members).where(and(inArray(t.members.userId, ids), eq(t.members.marketingOptIn, true)));
    recipients = ok.map((r) => r.userId);
  }
  if (!recipients.length) return;

  await db.insert(t.notifications).values(recipients.map((userId) => ({ userId, templateCode, title, body, link: opts.link, marketing: Boolean(opts.marketing) })));
  if (channels.includes("push")) await enqueue("push", { userIds: recipients, title, body, link: opts.link, marketing: opts.marketing, templateCode });
  if (channels.includes("email")) {
    const users = await db.select({ email: t.user.email }).from(t.user).where(inArray(t.user.id, recipients));
    for (const u of users) await enqueue("email", { to: u.email, subject: title, text: `${body}${opts.link ? `\n\nOpen in the app: ${opts.link}` : ""}` });
  }
}

/** Owners, purchasers and anyone who can approve requests in a business. */
export async function businessManagers(businessId: string): Promise<string[]> {
  const rows = await db.select({ userId: t.members.userId, role: t.members.role, canApprove: t.members.canApproveRequests }).from(t.members).where(and(eq(t.members.businessId, businessId), eq(t.members.status, "active")));
  return rows.filter((r) => r.role === "owner" || r.role === "purchaser" || r.canApprove).map((r) => r.userId);
}

export async function staffUserIds(area?: string): Promise<string[]> {
  const rows = await db.select().from(t.staff);
  return rows.filter((r) => r.role === "admin" || !area || r.areas.includes(area)).map((r) => r.userId);
}
