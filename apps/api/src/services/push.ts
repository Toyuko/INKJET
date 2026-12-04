/** Expo push service (APNs + FCM). Desktop and web use the in-app inbox. */
import { inArray } from "drizzle-orm";
import { db, t } from "../db";
import { env } from "../env";

export async function sendPush(userIds: string[], msg: { title: string; body: string; link?: string }) {
  if (!userIds.length) return { sent: 0 };
  const tokens = await db.select().from(t.pushTokens).where(inArray(t.pushTokens.userId, userIds));
  const expo = tokens.filter((x) => x.token.startsWith("ExponentPushToken[") || x.token.startsWith("ExpoPushToken["));
  if (!expo.length) return { sent: 0 };
  const messages = expo.map((x) => ({ to: x.token, title: msg.title, body: msg.body, sound: "default", data: { link: msg.link } }));
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", ...(env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    if (!res.ok) throw new Error(`Expo push failed: ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { data: { status: string; details?: { error?: string } }[] };
    json.data.forEach((r, j) => {
      if (r.status === "ok") sent++;
      if (r.details?.error === "DeviceNotRegistered") {
        const bad = expo[i + j];
        if (bad) void db.delete(t.pushTokens).where(inArray(t.pushTokens.token, [bad.token]));
      }
    });
  }
  return { sent };
}
