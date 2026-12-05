/**
 * Desktop notifications (v3 decision 53). Phones get push through Expo; the desktop app checks the same inbox every
 * few minutes and shows new items as Windows / macOS notifications (order updates, gateway alarms, special offers
 * the person opted in to). Clicking the app shows the item.
 */
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { api } from "./api";
import { loadPrefs } from "./prefs";
import { inTauri } from "./tauri";

function allowNotification(title: string, body: string): boolean {
  const prefs = loadPrefs();
  const text = `${title} ${body}`.toLowerCase();
  if (/(offer|promo|special|marketing|newsletter)/.test(text)) return prefs.notifyMarketing;
  if (/(gateway|offline|restored|site gateway)/.test(text)) return prefs.notifyGateway;
  if (/(alarm|ink low|ink empty|gate not|cartridge)/.test(text)) return prefs.notifyAlarms;
  if (/(order|quote|dispatch|delivery)/.test(text)) return prefs.notifyOrders;
  return true; // service / support messages stay on
}

const SEEN_KEY = "ijp.inbox.seen";
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};
const write = (ids: string[]) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-300)));
  } catch {
    /* storage unavailable — worst case a notification repeats once */
  }
};

let timer: ReturnType<typeof setInterval> | null = null;

export async function startInboxNotifications(everyMs = 5 * 60_000) {
  if (!inTauri || timer) return;
  let ok = await isPermissionGranted();
  if (!ok) ok = (await requestPermission()) === "granted";
  if (!ok) return;
  const tick = async () => {
    try {
      const items = await api.inbox.list();
      const seen = new Set(read());
      const first = seen.size === 0; // first run: don't flood with old items
      for (const n of items.filter((i) => !i.readAt && !seen.has(i.id)).slice(0, 5)) {
        if (!first && allowNotification(n.title, n.body)) {
          // Avoid putting emails / tokens in the preview — title + body only as issued by the API.
          sendNotification({ title: n.title, body: n.body });
        }
        seen.add(n.id);
      }
      write([...seen]);
    } catch {
      /* offline or signed out — try again next time */
    }
  };
  await tick();
  timer = setInterval(() => void tick(), everyMs);
}

export function stopInboxNotifications() {
  if (timer) clearInterval(timer);
  timer = null;
}
