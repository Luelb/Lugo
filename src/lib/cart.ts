import { useSyncExternalStore } from 'react';
import { MAX_LINES, MAX_QUANTITY, cartItemsSchema, type CartItem } from './checkout';

// The bag lives in this browser only (ids and quantities; prices always come from the server).
const KEY = 'lugo-bag-v1';
const EMPTY: CartItem[] = [];
let cache: CartItem[] | null = null;
const listeners = new Set<() => void>();

function read(): CartItem[] {
  if (typeof window === 'undefined') return EMPTY;
  if (cache) return cache;
  try {
    const parsed = cartItemsSchema.safeParse(JSON.parse(window.localStorage.getItem(KEY) ?? '[]'));
    cache = parsed.success ? parsed.data : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(items: CartItem[]) {
  cache = items;
  try { window.localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode: keep in memory */ }
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; listener(); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);

export const cart = {
  add(variantId: string, quantity: number) {
    const items = read();
    const existing = items.find(i => i.variant_id === variantId);
    if (!existing && items.length >= MAX_LINES) return;
    write(existing
      ? items.map(i => (i.variant_id === variantId ? { ...i, quantity: Math.min(MAX_QUANTITY, i.quantity + quantity) } : i))
      : [...items, { variant_id: variantId, quantity: Math.min(MAX_QUANTITY, quantity) }]);
  },
  set(variantId: string, quantity: number) {
    write(quantity <= 0 ? read().filter(i => i.variant_id !== variantId) : read().map(i => (i.variant_id === variantId ? { ...i, quantity: Math.min(MAX_QUANTITY, quantity) } : i)));
  },
  remove(variantId: string) { write(read().filter(i => i.variant_id !== variantId)); },
  clear() { write(EMPTY); },
};

// Opening the bag drawer from anywhere (e.g. right after "Add to bag").
let bagOpen = false;
const openListeners = new Set<() => void>();
export const bag = {
  open() { bagOpen = true; openListeners.forEach(l => l()); },
  close() { bagOpen = false; openListeners.forEach(l => l()); },
};
export const useBagOpen = () => useSyncExternalStore(
  l => { openListeners.add(l); return () => openListeners.delete(l); },
  () => bagOpen,
  () => false,
);
