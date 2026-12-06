/** Quote cart (items only — prices are worked out on the server when the quote is requested). */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export interface CartItem {
  productId: string;
  name: string;
  qty: number;
}

const STORAGE_KEY = "ijp.quote-cart.v1";

let items: CartItem[] = [];
let hydrated = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function persist() {
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items)).catch(() => undefined);
}

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    if (typeof r.productId !== "string" || typeof r.name !== "string") continue;
    const qty = typeof r.qty === "number" && r.qty > 0 ? Math.min(999, Math.floor(r.qty)) : 1;
    out.push({ productId: r.productId, name: r.name, qty });
  }
  return out;
}

/** Load cart from AsyncStorage once at app start. Safe to call multiple times. */
export async function hydrateCart(): Promise<void> {
  if (hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) items = sanitize(JSON.parse(raw));
  } catch {
    items = [];
  } finally {
    hydrated = true;
    emit();
  }
}

export const cart = {
  add(productId: string, name: string, qty = 1) {
    const e = items.find((i) => i.productId === productId);
    items = e
      ? items.map((i) => (i.productId === productId ? { ...i, qty: Math.min(999, i.qty + qty) } : i))
      : [...items, { productId, name, qty }];
    emit();
    persist();
  },
  setQty(productId: string, qty: number) {
    items = qty <= 0 ? items.filter((i) => i.productId !== productId) : items.map((i) => (i.productId === productId ? { ...i, qty } : i));
    emit();
    persist();
  },
  remove(productId: string) {
    items = items.filter((i) => i.productId !== productId);
    emit();
    persist();
  },
  clear() {
    items = [];
    emit();
    persist();
  },
  get: () => items,
  count: () => items.reduce((n, i) => n + i.qty, 0),
};

export function useCart() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
  );
}
