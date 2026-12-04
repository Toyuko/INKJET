/** Quote cart (items only — prices are worked out on the server when the quote is requested). */
import { useSyncExternalStore } from "react";

export interface CartItem {
  productId: string;
  name: string;
  qty: number;
}

let items: CartItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const cart = {
  add(productId: string, name: string, qty = 1) {
    const e = items.find((i) => i.productId === productId);
    items = e ? items.map((i) => (i.productId === productId ? { ...i, qty: i.qty + qty } : i)) : [...items, { productId, name, qty }];
    emit();
  },
  setQty(productId: string, qty: number) {
    items = qty <= 0 ? items.filter((i) => i.productId !== productId) : items.map((i) => (i.productId === productId ? { ...i, qty } : i));
    emit();
  },
  clear() {
    items = [];
    emit();
  },
  get: () => items,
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
